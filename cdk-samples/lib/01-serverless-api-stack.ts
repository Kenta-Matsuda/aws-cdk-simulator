import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as logs from 'aws-cdk-lib/aws-logs';

/**
 * サーバーレス REST API アーキテクチャ
 * API Gateway -> Lambda -> DynamoDB
 */
export class ServerlessApiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // DynamoDB テーブル
    const table = new dynamodb.Table(this, 'ItemsTable', {
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
    });

    // Lambda 関数 - GET /items
    const getItemsFn = new lambda.Function(this, 'GetItemsFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
        const { DynamoDBClient, ScanCommand } = require('@aws-sdk/client-dynamodb');
        const client = new DynamoDBClient({});
        exports.handler = async () => {
          const result = await client.send(new ScanCommand({ TableName: process.env.TABLE_NAME }));
          return { statusCode: 200, body: JSON.stringify(result.Items) };
        };
      `),
      environment: { TABLE_NAME: table.tableName },
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      logRetention: logs.RetentionDays.ONE_WEEK,
    });

    // Lambda 関数 - POST /items
    const createItemFn = new lambda.Function(this, 'CreateItemFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
        const { DynamoDBClient, PutItemCommand } = require('@aws-sdk/client-dynamodb');
        const client = new DynamoDBClient({});
        exports.handler = async (event) => {
          const body = JSON.parse(event.body);
          await client.send(new PutItemCommand({
            TableName: process.env.TABLE_NAME,
            Item: { id: { S: body.id }, name: { S: body.name } }
          }));
          return { statusCode: 201, body: JSON.stringify({ message: 'Created' }) };
        };
      `),
      environment: { TABLE_NAME: table.tableName },
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      logRetention: logs.RetentionDays.ONE_WEEK,
    });

    // DynamoDB テーブルへのアクセス権限付与
    table.grantReadData(getItemsFn);
    table.grantWriteData(createItemFn);

    // API Gateway REST API
    const api = new apigateway.RestApi(this, 'ItemsApi', {
      restApiName: 'Items Service',
      description: 'サーバーレスREST API',
      deployOptions: {
        stageName: 'prod',
        loggingLevel: apigateway.MethodLoggingLevel.INFO,
      },
    });

    const items = api.root.addResource('items');
    items.addMethod('GET', new apigateway.LambdaIntegration(getItemsFn));
    items.addMethod('POST', new apigateway.LambdaIntegration(createItemFn));

    // 出力
    new cdk.CfnOutput(this, 'ApiUrl', { value: api.url });
    new cdk.CfnOutput(this, 'TableName', { value: table.tableName });
  }
}
