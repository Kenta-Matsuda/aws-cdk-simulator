/**
 * CloudFormationテンプレートの型定義
 */

export interface CfnTemplate {
  AWSTemplateFormatVersion?: string;
  Description?: string;
  Metadata?: Record<string, unknown>;
  Parameters?: Record<string, CfnParameter>;
  Mappings?: Record<string, Record<string, Record<string, string>>>;
  Conditions?: Record<string, unknown>;
  Resources: Record<string, CfnResource>;
  Outputs?: Record<string, CfnOutput>;
  Rules?: Record<string, unknown>;
}

export interface CfnParameter {
  Type: string;
  Default?: string | number | boolean;
  Description?: string;
  AllowedValues?: (string | number)[];
  AllowedPattern?: string;
  ConstraintDescription?: string;
  MaxLength?: number;
  MinLength?: number;
  MaxValue?: number;
  MinValue?: number;
  NoEcho?: boolean;
}

export interface CfnResource {
  Type: string;
  Properties?: Record<string, unknown>;
  DependsOn?: string | string[];
  Metadata?: Record<string, unknown>;
  Condition?: string;
  DeletionPolicy?: string;
  UpdateReplacePolicy?: string;
}

export interface CfnOutput {
  Value: unknown;
  Description?: string;
  Export?: { Name: string };
  Condition?: string;
}

/**
 * 解析済みリソース情報
 */
export interface ParsedResource {
  logicalId: string;
  type: string;
  service: string;
  resourceType: string;
  properties: Record<string, unknown>;
  dependsOn: string[];
  conditions: string[];
  deletionPolicy: string;
  metadata: Record<string, unknown>;
}

/**
 * リソース間の依存関係
 */
export interface ResourceDependency {
  source: string;    // 依存元のlogicalId
  target: string;    // 依存先のlogicalId
  type: 'explicit' | 'implicit';  // 明示的(DependsOn) or 暗黙的(Ref/GetAtt)
  reference?: string; // 参照パス
}

/**
 * スタック解析結果
 */
export interface StackAnalysis {
  stackName: string;
  description: string;
  resources: ParsedResource[];
  dependencies: ResourceDependency[];
  parameters: Record<string, CfnParameter>;
  outputs: Record<string, CfnOutput>;
  resourceCountByService: Record<string, number>;
  warnings: ValidationWarning[];
}

/**
 * 検証警告
 */
export interface ValidationWarning {
  severity: 'error' | 'warning' | 'info';
  resourceId: string;
  resourceType: string;
  message: string;
  recommendation?: string;
}

/**
 * 差分結果
 */
export interface DiffResult {
  added: ParsedResource[];
  removed: ParsedResource[];
  modified: ResourceModification[];
}

export interface ResourceModification {
  logicalId: string;
  type: string;
  changes: PropertyChange[];
}

export interface PropertyChange {
  path: string;
  oldValue: unknown;
  newValue: unknown;
}

/**
 * コスト概算
 */
export interface CostEstimate {
  resourceId: string;
  resourceType: string;
  monthlyEstimateUSD: number | null;
  note: string;
}
