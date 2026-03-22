import { CostEstimate, ParsedResource } from './types';
import { t } from './i18n';

/**
 * 主要AWSリソースの概算コストを算出
 * ※ これは大まかな目安です。実際の料金はリージョン・使用量に依存します。
 */
export class CostEstimator {
  // us-east-1 基準の概算月額コスト (USD)
  private static readonly COST_MAP: Record<
    string,
    (props: Record<string, unknown>) => CostEstimate
  > = {
    'AWS::EC2::Instance': (props) => {
      const instanceType = (props.InstanceType as string) || 't3.micro';
      const costs: Record<string, number> = {
        't3.micro': 7.59,
        't3.small': 15.18,
        't3.medium': 30.37,
        't3.large': 60.74,
        't3.xlarge': 121.47,
        'm5.large': 69.12,
        'm5.xlarge': 138.24,
        'c5.large': 61.20,
        'r5.large': 90.72,
      };
      return {
        resourceId: '',
        resourceType: 'AWS::EC2::Instance',
        monthlyEstimateUSD: costs[instanceType] ?? null,
        note: t('costEc2Note', instanceType),
      };
    },

    'AWS::RDS::DBInstance': (props) => {
      const instanceClass = (props.DBInstanceClass as string) || 'db.t3.micro';
      const costs: Record<string, number> = {
        'db.t3.micro': 12.41,
        'db.t3.small': 24.82,
        'db.t3.medium': 49.64,
        'db.r5.large': 172.80,
        'db.r5.xlarge': 345.60,
      };
      const multiAZ = props.MultiAZ ? 2 : 1;
      const baseCost = costs[instanceClass] ?? null;
      return {
        resourceId: '',
        resourceType: 'AWS::RDS::DBInstance',
        monthlyEstimateUSD: baseCost ? baseCost * multiAZ : null,
        note: t('costRdsNote', `${instanceClass}${props.MultiAZ ? ' (Multi-AZ)' : ''}`),
      };
    },

    'AWS::Lambda::Function': (props) => {
      const memorySize = (props.MemorySize as number) || 128;
      return {
        resourceId: '',
        resourceType: 'AWS::Lambda::Function',
        monthlyEstimateUSD: null,
        note: t('costLambdaNote', String(memorySize)),
      };
    },

    'AWS::DynamoDB::Table': (props) => {
      const billingMode = (props.BillingMode as string) || 'PROVISIONED';
      if (billingMode === 'PAY_PER_REQUEST') {
        return {
          resourceId: '',
          resourceType: 'AWS::DynamoDB::Table',
          monthlyEstimateUSD: null,
          note: t('costDynamoOnDemand'),
        };
      }
      const throughput = props.ProvisionedThroughput as Record<string, number> | undefined;
      const rcu = throughput?.ReadCapacityUnits || 5;
      const wcu = throughput?.WriteCapacityUnits || 5;
      const cost = rcu * 0.00013 * 720 + wcu * 0.00065 * 720;
      return {
        resourceId: '',
        resourceType: 'AWS::DynamoDB::Table',
        monthlyEstimateUSD: Math.round(cost * 100) / 100,
        note: t('costDynamoProvisioned', String(rcu), String(wcu)),
      };
    },

    'AWS::S3::Bucket': () => ({
      resourceId: '',
      resourceType: 'AWS::S3::Bucket',
      monthlyEstimateUSD: null,
      note: t('costS3Note'),
    }),

    'AWS::ECS::Service': () => ({
      resourceId: '',
      resourceType: 'AWS::ECS::Service',
      monthlyEstimateUSD: null,
      note: t('costEcsNote'),
    }),

    'AWS::ElasticLoadBalancingV2::LoadBalancer': (props) => {
      const type = (props.Type as string) || 'application';
      const costs: Record<string, number> = {
        application: 16.43,
        network: 16.43,
        gateway: 16.43,
      };
      return {
        resourceId: '',
        resourceType: 'AWS::ElasticLoadBalancingV2::LoadBalancer',
        monthlyEstimateUSD: costs[type] ?? 16.43,
        note: t('costLbNote', type),
      };
    },

    'AWS::CloudFront::Distribution': () => ({
      resourceId: '',
      resourceType: 'AWS::CloudFront::Distribution',
      monthlyEstimateUSD: null,
      note: t('costCloudFrontNote'),
    }),

    'AWS::SNS::Topic': () => ({
      resourceId: '',
      resourceType: 'AWS::SNS::Topic',
      monthlyEstimateUSD: 0,
      note: t('costSnsNote'),
    }),

    'AWS::SQS::Queue': () => ({
      resourceId: '',
      resourceType: 'AWS::SQS::Queue',
      monthlyEstimateUSD: 0,
      note: t('costSqsNote'),
    }),

    'AWS::Logs::LogGroup': () => ({
      resourceId: '',
      resourceType: 'AWS::Logs::LogGroup',
      monthlyEstimateUSD: null,
      note: t('costLogsNote'),
    }),
  };

  /**
   * リソースリストからコスト概算を返す
   */
  static estimate(resources: ParsedResource[]): CostEstimate[] {
    const estimates: CostEstimate[] = [];

    for (const resource of resources) {
      const estimator = this.COST_MAP[resource.type];
      if (estimator) {
        const estimate = estimator(resource.properties);
        estimate.resourceId = resource.logicalId;
        estimates.push(estimate);
      }
    }

    return estimates;
  }

  /**
   * 合計概算コストを算出
   */
  static totalEstimate(estimates: CostEstimate[]): {
    total: number;
    hasUnknown: boolean;
  } {
    let total = 0;
    let hasUnknown = false;

    for (const est of estimates) {
      if (est.monthlyEstimateUSD !== null) {
        total += est.monthlyEstimateUSD;
      } else {
        hasUnknown = true;
      }
    }

    return { total: Math.round(total * 100) / 100, hasUnknown };
  }
}
