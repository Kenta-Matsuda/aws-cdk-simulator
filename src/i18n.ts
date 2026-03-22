interface Messages {
  // CLI
  cliDescription: string;
  cliAnalyzeDesc: string;
  cliProjectPath: string;
  cliTemplateOption: string;
  cliStackNameOption: string;
  cliLoadingTemplate: string;
  cliAnalyzingProject: string;
  cliNoTemplatesFound: string;
  cliMultipleStacks: string;
  cliVisualizeDesc: string;
  cliPortOption: string;
  cliServerStarted: string;
  cliPressCtrlC: string;
  cliValidateDesc: string;
  cliNoWarnings: string;
  cliDiffDesc: string;
  cliOldTemplate: string;
  cliNewTemplate: string;
  cliError: string;

  // Renderer
  rendererTitle: string;
  rendererStackOverview: string;
  rendererStackName: string;
  rendererDescription: string;
  rendererResourceCount: string;
  rendererParameterCount: string;
  rendererOutputCount: string;
  rendererResourceByService: string;
  rendererResourceTree: string;
  rendererDependencies: string;
  rendererExplicit: string;
  rendererImplicit: string;
  rendererParameters: string;
  rendererRequired: string;
  rendererOutputs: string;
  rendererCostTitle: string;
  rendererCostPerMonth: string;
  rendererUsageDependent: string;
  rendererCostTotal: string;
  rendererCostTotalValue: string;
  rendererCostNotIncluded: string;
  rendererCostDisclaimer: string;
  rendererValidationTitle: string;
  rendererNoChanges: string;
  rendererDiffTitle: string;
  rendererAdded: string;
  rendererRemoved: string;
  rendererModified: string;

  // Validator
  valDeletionPolicy: string;
  valDeletionPolicyRec: string;
  valSgOpenPort: string;
  valSgOpenPortRec: string;
  valS3NoEncryption: string;
  valS3NoEncryptionRec: string;
  valS3NoPublicBlock: string;
  valS3NoPublicBlockRec: string;
  valS3NoVersioning: string;
  valS3NoVersioningRec: string;
  valIamWildcardAction: string;
  valIamWildcardActionRec: string;
  valIamWildcardResource: string;
  valIamWildcardResourceRec: string;
  valRdsPublicAccess: string;
  valRdsPublicAccessRec: string;
  valRdsNoEncryption: string;
  valRdsNoEncryptionRec: string;
  valRdsNoMultiAz: string;
  valRdsNoMultiAzRec: string;
  valLambdaNoTimeout: string;
  valLambdaNoTimeoutRec: string;
  valLambdaNoMemory: string;
  valLambdaNoMemoryRec: string;
  valLambdaSecret: string;
  valLambdaSecretRec: string;

  // Cost
  costEc2Note: string;
  costRdsNote: string;
  costLambdaNote: string;
  costDynamoOnDemand: string;
  costDynamoProvisioned: string;
  costS3Note: string;
  costEcsNote: string;
  costLbNote: string;
  costCloudFrontNote: string;
  costSnsNote: string;
  costSqsNote: string;
  costLogsNote: string;

  // Parser
  parserProjectNotFound: string;
  parserRunningCdkSynth: string;
  parserCdkSynthFailed: string;
  parserCdkOutNotFound: string;
  parserNoTemplates: string;
  parserTemplateNotFound: string;

  // Visualizer
  vizPageTitle: string;
  vizHeaderTitle: string;
  vizTemplateLabel: string;
  vizCurrentTemplate: string;
  vizLoading: string;
  vizResources: string;
  vizDependenciesStat: string;
  vizWarnings: string;
  vizEstMonth: string;
  vizSearchPlaceholder: string;
  vizResourcesTab: string;
  vizWarningsTab: string;
  vizCostsTab: string;
  vizNoWarnings: string;
  vizDependent: string;
  vizTotalFixed: string;
  vizPerMonth: string;
  vizUsageNote: string;
  vizLegend: string;
  vizCompute: string;
  vizStorage: string;
  vizDatabase: string;
  vizNetworking: string;
  vizSecurity: string;
  vizIntegration: string;
  vizExplicitDep: string;
  vizImplicitRef: string;
  vizVpcBoundary: string;
  vizPublicSubnet: string;
  vizPrivateSubnet: string;
  vizProperties: string;
  vizType: string;
  vizService: string;
  vizResource: string;
  vizDeletionPolicy: string;
  vizDependsOn: string;
  vizDependedBy: string;
  vizWarning: string;
  vizZoomIn: string;
  vizZoomOut: string;
  vizFit: string;
  vizInvalidTemplate: string;
  vizTemplateNotFound: string;
  vizLoadFailed: string;
  vizFailedToLoadTemplates: string;
  vizLoadError: string;
  vizZonePublicSubnets: string;
  vizZonePrivateSubnets: string;
  vizZoneSecurityGroups: string;
  vizZoneVpcNetworking: string;
  vizZoneVpc: string;
  vizZoneServerless: string;
  vizZoneIamManagement: string;
  vizUploadBtn: string;
  vizUploadTitle: string;
  vizUploadInvalid: string;
  vizUploadParseFailed: string;
}

const en: Messages = {
  // CLI
  cliDescription: 'AWS CDK Pre-deployment Simulator',
  cliAnalyzeDesc: 'Analyze and display CDK stack resource configuration',
  cliProjectPath: 'CDK project path',
  cliTemplateOption: 'Specify template file directly',
  cliStackNameOption: 'Stack name',
  cliLoadingTemplate: 'Loading template: ',
  cliAnalyzingProject: 'Analyzing CDK project: ',
  cliNoTemplatesFound: 'No templates found',
  cliMultipleStacks: ' stacks found. Showing the first stack.',
  cliVisualizeDesc: 'Visualize resource dependency graph in browser',
  cliPortOption: 'Port number',
  cliServerStarted: 'Visualization server started in browser:',
  cliPressCtrlC: 'Press Ctrl+C to exit',
  cliValidateDesc: 'Validate security best practices',
  cliNoWarnings: 'No validation warnings',
  cliDiffDesc: 'Compare two template diffs',
  cliOldTemplate: 'Old template path',
  cliNewTemplate: 'New template path',
  cliError: 'Error: ',

  // Renderer
  rendererTitle: 'AWS CDK Simulator - Stack Analysis Results',
  rendererStackOverview: 'Stack Overview',
  rendererStackName: 'Stack Name:',
  rendererDescription: 'Description:',
  rendererResourceCount: 'Resources:',
  rendererParameterCount: 'Parameters:',
  rendererOutputCount: 'Outputs:',
  rendererResourceByService: 'Resources by Service',
  rendererResourceTree: 'Resource Tree',
  rendererDependencies: 'Dependencies',
  rendererExplicit: '[Explicit]',
  rendererImplicit: '[Implicit: %s]',
  rendererParameters: 'Parameters',
  rendererRequired: '(required)',
  rendererOutputs: 'Outputs',
  rendererCostTitle: 'Monthly Cost Estimate (us-east-1, On-Demand)',
  rendererCostPerMonth: '/mo',
  rendererUsageDependent: 'Usage-based',
  rendererCostTotal: 'Total (fixed):',
  rendererCostTotalValue: '/mo',
  rendererCostNotIncluded: '* Usage-dependent resources are not included',
  rendererCostDisclaimer: '* These are estimates. Please confirm with the AWS Pricing Calculator',
  rendererValidationTitle: 'Validation Results (%d errors, %d warnings, %d info)',
  rendererNoChanges: 'No changes',
  rendererDiffTitle: 'Template Diff',
  rendererAdded: 'Added (%d)',
  rendererRemoved: 'Removed (%d)',
  rendererModified: 'Modified (%d)',

  // Validator
  valDeletionPolicy: 'DeletionPolicy is not set for a stateful resource',
  valDeletionPolicyRec: 'Set to Retain or Snapshot to prevent accidental data loss',
  valSgOpenPort: 'Port %s is open to all IP addresses (0.0.0.0/0)',
  valSgOpenPortRec: 'Restrict to the minimum required CIDR range',
  valS3NoEncryption: 'Bucket encryption is not explicitly configured',
  valS3NoEncryptionRec: 'Enable SSE-S3 or SSE-KMS encryption',
  valS3NoPublicBlock: 'Public access block is not configured',
  valS3NoPublicBlockRec: 'Enable BlockPublicAcls etc. to prevent public access',
  valS3NoVersioning: 'Versioning is not enabled',
  valS3NoVersioningRec: 'Consider enabling versioning for important data',
  valIamWildcardAction: 'Wildcard (*) actions are allowed',
  valIamWildcardActionRec: 'Restrict to minimum required actions (principle of least privilege)',
  valIamWildcardResource: 'Permissions granted to all resources (*)',
  valIamWildcardResourceRec: 'Specify specific resource ARNs',
  valRdsPublicAccess: 'RDS instance is set to publicly accessible',
  valRdsPublicAccessRec: 'Set PubliclyAccessible to false for VPC-only access',
  valRdsNoEncryption: 'Storage encryption is disabled',
  valRdsNoEncryptionRec: 'Set StorageEncrypted to true',
  valRdsNoMultiAz: 'Multi-AZ is disabled',
  valRdsNoMultiAzRec: 'Consider enabling Multi-AZ for production environments',
  valLambdaNoTimeout: 'Timeout is not specified (default: 3s)',
  valLambdaNoTimeoutRec: 'Set an appropriate timeout value for your use case',
  valLambdaNoMemory: 'Memory size is not specified (default: 128MB)',
  valLambdaNoMemoryRec: 'Set an appropriate memory size for your use case',
  valLambdaSecret: 'Environment variable "%s" may contain secret information',
  valLambdaSecretRec: 'Use AWS Secrets Manager or Parameter Store (SecureString)',

  // Cost
  costEc2Note: 'Instance type: %s (On-Demand, us-east-1)',
  costRdsNote: 'Class: %s (us-east-1)',
  costLambdaNote: 'Memory: %sMB (depends on request count, free tier: 1M requests/mo)',
  costDynamoOnDemand: 'On-Demand mode (depends on request count)',
  costDynamoProvisioned: 'Provisioned: RCU=%s, WCU=%s (us-east-1)',
  costS3Note: 'Depends on storage and request count (S3 Standard: $0.023/GB)',
  costEcsNote: 'Fargate: depends on vCPU/memory and task count',
  costLbNote: '%s LB base charge (LCU additional)',
  costCloudFrontNote: 'Depends on data transfer ($0.085/GB, first 10TB)',
  costSnsNote: 'Free tier: 1M requests/mo',
  costSqsNote: 'Free tier: 1M requests/mo',
  costLogsNote: 'Depends on data ingestion ($0.50/GB)',

  // Parser
  parserProjectNotFound: 'CDK project not found: %s',
  parserRunningCdkSynth: 'Running cdk synth...',
  parserCdkSynthFailed: 'cdk synth failed: %s',
  parserCdkOutNotFound: 'cdk.out directory not found: %s',
  parserNoTemplates: 'No template files found',
  parserTemplateNotFound: 'Template file not found: %s',

  // Visualizer
  vizPageTitle: 'AWS CDK Simulator – %s',
  vizHeaderTitle: 'AWS CDK Simulator – Architecture Diagram',
  vizTemplateLabel: 'Template:',
  vizCurrentTemplate: '-- Current Template --',
  vizLoading: 'Loading...',
  vizResources: 'Resources',
  vizDependenciesStat: 'Dependencies',
  vizWarnings: 'Warnings',
  vizEstMonth: 'Est./Month',
  vizSearchPlaceholder: 'Search resources...',
  vizResourcesTab: 'Resources',
  vizWarningsTab: 'Warnings',
  vizCostsTab: 'Costs',
  vizNoWarnings: 'No validation warnings',
  vizDependent: 'Dep.',
  vizTotalFixed: 'Total (fixed)',
  vizPerMonth: '/mo',
  vizUsageNote: '* Usage-dependent resources not included',
  vizLegend: 'Legend',
  vizCompute: 'Compute',
  vizStorage: 'Storage',
  vizDatabase: 'Database',
  vizNetworking: 'Networking',
  vizSecurity: 'Security',
  vizIntegration: 'Integration',
  vizExplicitDep: 'Explicit dependency',
  vizImplicitRef: 'Implicit reference',
  vizVpcBoundary: 'VPC Boundary',
  vizPublicSubnet: 'Public Subnet',
  vizPrivateSubnet: 'Private Subnet',
  vizProperties: 'Properties',
  vizType: 'Type',
  vizService: 'Service',
  vizResource: 'Resource',
  vizDeletionPolicy: 'Deletion Policy',
  vizDependsOn: 'Depends On',
  vizDependedBy: 'Depended By',
  vizWarning: 'Warning',
  vizZoomIn: 'Zoom In',
  vizZoomOut: 'Zoom Out',
  vizFit: 'Fit',
  vizInvalidTemplate: 'Invalid template name',
  vizTemplateNotFound: 'Template not found',
  vizLoadFailed: 'Load failed',
  vizFailedToLoadTemplates: 'Failed to load templates',
  vizLoadError: 'Load error: ',
  vizZonePublicSubnets: 'Public Subnets',
  vizZonePrivateSubnets: 'Private Subnets',
  vizZoneSecurityGroups: 'Security Groups',
  vizZoneVpcNetworking: 'VPC Networking',
  vizZoneVpc: 'VPC',
  vizZoneServerless: 'Serverless / Global',
  vizZoneIamManagement: 'IAM / Management',
  vizUploadBtn: 'Open File...',
  vizUploadTitle: 'Load a local CloudFormation JSON file',
  vizUploadInvalid: 'Invalid CloudFormation template (missing Resources section)',
  vizUploadParseFailed: 'Failed to parse template file',
};

/** Get a translated message. Use %s for string substitution. */
export function t(key: keyof Messages, ...args: (string | number)[]): string {
  const msg = en[key] || key;
  if (args.length === 0) return msg;
  let i = 0;
  return msg.replace(/%[sd]/g, () => String(args[i++] ?? ''));
}
