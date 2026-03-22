import { CfnTemplate, ValidationWarning } from './types';
import { t } from './i18n';

/**
 * CloudFormationテンプレートの検証ルール
 */
export class Validator {
  static validate(template: CfnTemplate): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    for (const [logicalId, resource] of Object.entries(
      template.Resources || {}
    )) {
      const props = (resource.Properties || {}) as Record<string, unknown>;

      // セキュリティグループの検証
      if (resource.Type === 'AWS::EC2::SecurityGroup') {
        warnings.push(...this.checkSecurityGroup(logicalId, props));
      }

      // S3バケットの検証
      if (resource.Type === 'AWS::S3::Bucket') {
        warnings.push(...this.checkS3Bucket(logicalId, props));
      }

      // IAMロール/ポリシーの検証
      if (
        resource.Type === 'AWS::IAM::Role' ||
        resource.Type === 'AWS::IAM::Policy'
      ) {
        warnings.push(...this.checkIamPolicy(logicalId, resource.Type, props));
      }

      // RDS検証
      if (resource.Type === 'AWS::RDS::DBInstance') {
        warnings.push(...this.checkRdsInstance(logicalId, props));
      }

      // Lambda検証
      if (resource.Type === 'AWS::Lambda::Function') {
        warnings.push(...this.checkLambdaFunction(logicalId, props));
      }

      // DeletionPolicy未指定のステートフルリソース
      if (this.isStatefulResource(resource.Type) && !resource.DeletionPolicy) {
        warnings.push({
          severity: 'warning',
          resourceId: logicalId,
          resourceType: resource.Type,
          message: t('valDeletionPolicy'),
          recommendation: t('valDeletionPolicyRec'),
        });
      }
    }

    return warnings;
  }

  private static checkSecurityGroup(
    logicalId: string,
    props: Record<string, unknown>
  ): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];
    const ingress = props.SecurityGroupIngress as
      | Array<Record<string, unknown>>
      | undefined;

    if (ingress) {
      for (const rule of ingress) {
        if (
          rule.CidrIp === '0.0.0.0/0' ||
          rule.CidrIpv6 === '::/0'
        ) {
          const port = rule.FromPort || 'all';
          warnings.push({
            severity: rule.FromPort === 22 || rule.FromPort === 3389 ? 'error' : 'warning',
            resourceId: logicalId,
            resourceType: 'AWS::EC2::SecurityGroup',
            message: t('valSgOpenPort', String(port)),
            recommendation: t('valSgOpenPortRec'),
          });
        }
      }
    }

    return warnings;
  }

  private static checkS3Bucket(
    logicalId: string,
    props: Record<string, unknown>
  ): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    if (!props.BucketEncryption) {
      warnings.push({
        severity: 'warning',
        resourceId: logicalId,
        resourceType: 'AWS::S3::Bucket',
        message: t('valS3NoEncryption'),
        recommendation: t('valS3NoEncryptionRec'),
      });
    }

    if (!props.PublicAccessBlockConfiguration) {
      warnings.push({
        severity: 'warning',
        resourceId: logicalId,
        resourceType: 'AWS::S3::Bucket',
        message: t('valS3NoPublicBlock'),
        recommendation: t('valS3NoPublicBlockRec'),
      });
    }

    if (!props.VersioningConfiguration) {
      warnings.push({
        severity: 'info',
        resourceId: logicalId,
        resourceType: 'AWS::S3::Bucket',
        message: t('valS3NoVersioning'),
        recommendation: t('valS3NoVersioningRec'),
      });
    }

    return warnings;
  }

  private static checkIamPolicy(
    logicalId: string,
    resourceType: string,
    props: Record<string, unknown>
  ): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];
    const policies = this.extractPolicyStatements(props);

    for (const statement of policies) {
      if (statement.Effect === 'Allow') {
        const actions = Array.isArray(statement.Action)
          ? statement.Action
          : [statement.Action];
        const resources = Array.isArray(statement.Resource)
          ? statement.Resource
          : [statement.Resource];

        if (actions.includes('*')) {
          warnings.push({
            severity: 'error',
            resourceId: logicalId,
            resourceType: resourceType,
            message: t('valIamWildcardAction'),
            recommendation: t('valIamWildcardActionRec'),
          });
        }

        if (resources.includes('*')) {
          warnings.push({
            severity: 'warning',
            resourceId: logicalId,
            resourceType: resourceType,
            message: t('valIamWildcardResource'),
            recommendation: t('valIamWildcardResourceRec'),
          });
        }
      }
    }

    return warnings;
  }

  private static extractPolicyStatements(
    props: Record<string, unknown>
  ): Array<Record<string, unknown>> {
    const statements: Array<Record<string, unknown>> = [];

    // AssumeRolePolicyDocument
    const assumeRole = props.AssumeRolePolicyDocument as
      | Record<string, unknown>
      | undefined;
    if (assumeRole?.Statement) {
      statements.push(
        ...(assumeRole.Statement as Array<Record<string, unknown>>)
      );
    }

    // Policies (inline)
    const policies = props.Policies as
      | Array<Record<string, unknown>>
      | undefined;
    if (policies) {
      for (const policy of policies) {
        const doc = policy.PolicyDocument as Record<string, unknown>;
        if (doc?.Statement) {
          statements.push(
            ...(doc.Statement as Array<Record<string, unknown>>)
          );
        }
      }
    }

    // PolicyDocument (for AWS::IAM::Policy)
    const policyDoc = props.PolicyDocument as Record<string, unknown> | undefined;
    if (policyDoc?.Statement) {
      statements.push(
        ...(policyDoc.Statement as Array<Record<string, unknown>>)
      );
    }

    return statements;
  }

  private static checkRdsInstance(
    logicalId: string,
    props: Record<string, unknown>
  ): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    if (props.PubliclyAccessible === true) {
      warnings.push({
        severity: 'error',
        resourceId: logicalId,
        resourceType: 'AWS::RDS::DBInstance',
        message: t('valRdsPublicAccess'),
        recommendation: t('valRdsPublicAccessRec'),
      });
    }

    if (!props.StorageEncrypted) {
      warnings.push({
        severity: 'warning',
        resourceId: logicalId,
        resourceType: 'AWS::RDS::DBInstance',
        message: t('valRdsNoEncryption'),
        recommendation: t('valRdsNoEncryptionRec'),
      });
    }

    if (!props.MultiAZ) {
      warnings.push({
        severity: 'info',
        resourceId: logicalId,
        resourceType: 'AWS::RDS::DBInstance',
        message: t('valRdsNoMultiAz'),
        recommendation: t('valRdsNoMultiAzRec'),
      });
    }

    return warnings;
  }

  private static checkLambdaFunction(
    logicalId: string,
    props: Record<string, unknown>
  ): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    if (!props.Timeout) {
      warnings.push({
        severity: 'info',
        resourceId: logicalId,
        resourceType: 'AWS::Lambda::Function',
        message: t('valLambdaNoTimeout'),
        recommendation: t('valLambdaNoTimeoutRec'),
      });
    }

    if (!props.MemorySize) {
      warnings.push({
        severity: 'info',
        resourceId: logicalId,
        resourceType: 'AWS::Lambda::Function',
        message: t('valLambdaNoMemory'),
        recommendation: t('valLambdaNoMemoryRec'),
      });
    }

    const env = props.Environment as Record<string, unknown> | undefined;
    if (env?.Variables) {
      const vars = env.Variables as Record<string, unknown>;
      for (const [key] of Object.entries(vars)) {
        const lowerKey = key.toLowerCase();
        if (
          lowerKey.includes('password') ||
          lowerKey.includes('secret') ||
          lowerKey.includes('api_key') ||
          lowerKey.includes('apikey')
        ) {
          warnings.push({
            severity: 'error',
            resourceId: logicalId,
            resourceType: 'AWS::Lambda::Function',
            message: t('valLambdaSecret', key),
            recommendation: t('valLambdaSecretRec'),
          });
        }
      }
    }

    return warnings;
  }

  private static isStatefulResource(type: string): boolean {
    const statefulTypes = [
      'AWS::RDS::DBInstance',
      'AWS::RDS::DBCluster',
      'AWS::DynamoDB::Table',
      'AWS::S3::Bucket',
      'AWS::EFS::FileSystem',
      'AWS::Elasticsearch::Domain',
      'AWS::OpenSearchService::Domain',
      'AWS::Neptune::DBCluster',
      'AWS::DocDB::DBCluster',
    ];
    return statefulTypes.includes(type);
  }
}
