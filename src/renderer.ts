import chalk from 'chalk';
import {
  StackAnalysis,
  DiffResult,
  CostEstimate,
  ValidationWarning,
} from './types';
import { CostEstimator } from './cost';
import { t } from './i18n';

/**
 * AWS service short labels (text)
 */
const SERVICE_ICONS: Record<string, string> = {
  EC2: '[EC2]',
  S3: '[S3]',
  Lambda: '[Lambda]',
  DynamoDB: '[DDB]',
  RDS: '[RDS]',
  IAM: '[IAM]',
  CloudFront: '[CF]',
  SNS: '[SNS]',
  SQS: '[SQS]',
  ECS: '[ECS]',
  EKS: '[EKS]',
  ElasticLoadBalancingV2: '[ELB]',
  ApiGateway: '[APIGW]',
  ApiGatewayV2: '[APIGW]',
  StepFunctions: '[SFn]',
  CloudWatch: '[CW]',
  Logs: '[Logs]',
  KMS: '[KMS]',
  SecretsManager: '[SM]',
  SSM: '[SSM]',
  Route53: '[R53]',
  CertificateManager: '[ACM]',
  WAFv2: '[WAF]',
  Cognito: '[Cog]',
  EventBridge: '[EB]',
  Events: '[Evt]',
  CodePipeline: '[CP]',
  CodeBuild: '[CB]',
  CDK: '[CDK]',
  CloudFormation: '[CFn]',
  Custom: '[Cst]',
};

function getIcon(service: string): string {
  return SERVICE_ICONS[service] || '[*]';
}

/** Terminal display width (CJK full-width = 2 columns) */
function displayWidth(s: string): number {
  let w = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    // CJK Unified Ideographs, Hiragana, Katakana, Fullwidth Forms, etc.
    if (
      (cp >= 0x3000 && cp <= 0x9fff) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xff01 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) ||
      (cp >= 0x20000 && cp <= 0x2fa1f)
    ) {
      w += 2;
    } else {
      w += 1;
    }
  }
  return w;
}

/**
 * ターミナルにスタック解析結果をレンダリング
 */
export class CliRenderer {
  /**
   * スタック解析結果を表示
   */
  static renderAnalysis(analysis: StackAnalysis): void {
    const boxWidth = 54;
    const titleText = `  ${t('rendererTitle')}`;
    const pad = Math.max(0, boxWidth - displayWidth(titleText));

    console.log('');
    console.log(
      chalk.bold.cyan('╔' + '═'.repeat(boxWidth) + '╗')
    );
    console.log(
      chalk.bold.cyan('║') +
        chalk.bold.white(titleText) +
        ' '.repeat(pad) +
        chalk.bold.cyan('║')
    );
    console.log(
      chalk.bold.cyan('╚' + '═'.repeat(boxWidth) + '╝')
    );
    console.log('');

    console.log(chalk.bold.yellow(`[Stack] ${t('rendererStackOverview')}`));
    console.log(chalk.gray('─'.repeat(55)));
    console.log(`  ${t('rendererStackName')}   ${chalk.white(analysis.stackName)}`);
    if (analysis.description) {
      console.log(`  ${t('rendererDescription')}         ${chalk.white(analysis.description)}`);
    }
    console.log(
      `  ${t('rendererResourceCount')}   ${chalk.green(analysis.resources.length.toString())}`
    );
    console.log(
      `  ${t('rendererParameterCount')} ${chalk.green(
        Object.keys(analysis.parameters).length.toString()
      )}`
    );
    console.log(
      `  ${t('rendererOutputCount')}       ${chalk.green(
        Object.keys(analysis.outputs).length.toString()
      )}`
    );
    console.log('');

    console.log(chalk.bold.yellow(`[Services] ${t('rendererResourceByService')}`));
    console.log(chalk.gray('─'.repeat(55)));
    const sortedServices = Object.entries(analysis.resourceCountByService).sort(
      (a, b) => b[1] - a[1]
    );
    for (const [service, count] of sortedServices) {
      const icon = getIcon(service);
      const label = `${icon} ${service}`;
      const padded = label + ' '.repeat(Math.max(0, 34 - displayWidth(label)));
      const bar = chalk.green('█'.repeat(Math.min(count * 2, 40)));
      console.log(`  ${chalk.white(padded)} ${bar} ${count}`);
    }
    console.log('');

    console.log(chalk.bold.yellow(`[Tree] ${t('rendererResourceTree')}`));
    console.log(chalk.gray('─'.repeat(55)));
    this.renderResourceTree(analysis);
    console.log('');

    if (analysis.dependencies.length > 0) {
      console.log(chalk.bold.yellow(`[Deps] ${t('rendererDependencies')}`));
      console.log(chalk.gray('─'.repeat(55)));
      for (const dep of analysis.dependencies) {
        const arrow =
          dep.type === 'explicit'
            ? chalk.red('══>')
            : chalk.blue('──>');
        const label =
          dep.type === 'explicit'
            ? chalk.red(` ${t('rendererExplicit')}`)
            : chalk.blue(` ${t('rendererImplicit', dep.reference || '')}`);
        console.log(`  ${dep.source} ${arrow} ${dep.target}${label}`);
      }
      console.log('');
    }

    if (Object.keys(analysis.parameters).length > 0) {
      console.log(chalk.bold.yellow(`[Params] ${t('rendererParameters')}`));
      console.log(chalk.gray('─'.repeat(55)));
      for (const [name, param] of Object.entries(analysis.parameters)) {
        const defaultVal = param.Default !== undefined
          ? chalk.green(` = ${param.Default}`)
          : chalk.gray(` ${t('rendererRequired')}`);
        console.log(
          `  ${chalk.white(name)} ${chalk.gray(`[${param.Type}]`)}${defaultVal}`
        );
        if (param.Description) {
          console.log(`    ${chalk.gray(param.Description)}`);
        }
      }
      console.log('');
    }

    if (Object.keys(analysis.outputs).length > 0) {
      console.log(chalk.bold.yellow(`[Outputs] ${t('rendererOutputs')}`));
      console.log(chalk.gray('─'.repeat(55)));
      for (const [name, output] of Object.entries(analysis.outputs)) {
        console.log(`  ${chalk.white(name)}`);
        if (output.Description) {
          console.log(`    ${chalk.gray(output.Description)}`);
        }
        if (output.Export) {
          console.log(
            `    ${chalk.cyan('Export:')} ${output.Export.Name}`
          );
        }
      }
      console.log('');
    }

    // コスト概算
    const costEstimates = CostEstimator.estimate(analysis.resources);
    if (costEstimates.length > 0) {
      this.renderCostEstimates(costEstimates);
    }

    // 検証結果
    if (analysis.warnings.length > 0) {
      this.renderWarnings(analysis.warnings);
    } else {
      console.log(chalk.green(t('cliNoWarnings')));
      console.log('');
    }
  }

  /**
   * リソースをサービス別にツリー表示
   */
  private static renderResourceTree(analysis: StackAnalysis): void {
    const byService = new Map<string, typeof analysis.resources>();

    for (const resource of analysis.resources) {
      const list = byService.get(resource.service) || [];
      list.push(resource);
      byService.set(resource.service, list);
    }

    const services = Array.from(byService.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );

    for (let si = 0; si < services.length; si++) {
      const [service, resources] = services[si];
      const isLastService = si === services.length - 1;
      const icon = getIcon(service);
      const svcPrefix = isLastService ? '      ' : '│     ';
      console.log(
        `  ${isLastService ? '└' : '├'}── ${icon} ${chalk.bold.white(service)}`
      );

      for (let ri = 0; ri < resources.length; ri++) {
        const resource = resources[ri];
        const isLastResource = ri === resources.length - 1;
        const resBranch = isLastResource ? '└──' : '├──';

        console.log(
          `  ${svcPrefix}${resBranch} ${chalk.cyan(resource.logicalId)} ${chalk.gray(
            `(${resource.resourceType})`
          )}`
        );

        // 主要なプロパティを表示
        const keyProps = this.getKeyProperties(resource.type, resource.properties);
        if (keyProps.length > 0) {
          const resPrefix = isLastResource ? '    ' : '│   ';
          for (let pi = 0; pi < keyProps.length; pi++) {
            console.log(
              `  ${svcPrefix}${resPrefix}  ${chalk.gray('•')} ${chalk.gray(
                keyProps[pi]
              )}`
            );
          }
        }
      }
    }
  }

  /**
   * リソースタイプに応じた主要プロパティを抽出
   */
  private static getKeyProperties(
    type: string,
    props: Record<string, unknown>
  ): string[] {
    const result: string[] = [];

    switch (type) {
      case 'AWS::EC2::Instance':
        if (props.InstanceType) result.push(`InstanceType: ${props.InstanceType}`);
        if (props.ImageId) result.push(`AMI: ${props.ImageId}`);
        break;
      case 'AWS::Lambda::Function':
        if (props.Runtime) result.push(`Runtime: ${props.Runtime}`);
        if (props.MemorySize) result.push(`Memory: ${props.MemorySize}MB`);
        if (props.Timeout) result.push(`Timeout: ${props.Timeout}s`);
        if (props.Handler) result.push(`Handler: ${props.Handler}`);
        break;
      case 'AWS::S3::Bucket':
        if (props.BucketName) result.push(`Bucket: ${props.BucketName}`);
        if (props.VersioningConfiguration)
          result.push('Versioning: enabled');
        break;
      case 'AWS::DynamoDB::Table':
        if (props.TableName) result.push(`Table: ${props.TableName}`);
        if (props.BillingMode) result.push(`BillingMode: ${props.BillingMode}`);
        break;
      case 'AWS::RDS::DBInstance':
        if (props.DBInstanceClass) result.push(`Class: ${props.DBInstanceClass}`);
        if (props.Engine) result.push(`Engine: ${props.Engine}`);
        if (props.MultiAZ) result.push('MultiAZ: true');
        break;
      case 'AWS::ECS::Service':
        if (props.DesiredCount) result.push(`DesiredCount: ${props.DesiredCount}`);
        if (props.LaunchType) result.push(`LaunchType: ${props.LaunchType}`);
        break;
      case 'AWS::EC2::SecurityGroup':
        if (props.GroupDescription) result.push(`Desc: ${props.GroupDescription}`);
        break;
      case 'AWS::IAM::Role':
        if (props.RoleName) result.push(`Role: ${props.RoleName}`);
        break;
      case 'AWS::ElasticLoadBalancingV2::LoadBalancer':
        if (props.Type) result.push(`Type: ${props.Type}`);
        if (props.Scheme) result.push(`Scheme: ${props.Scheme}`);
        break;
    }

    // DeletionPolicy
    // (handled at resource level)

    return result;
  }

  /**
   * コスト概算を表示
   */
  private static renderCostEstimates(estimates: CostEstimate[]): void {
    console.log(chalk.bold.yellow(`[Cost] ${t('rendererCostTitle')}`));
    console.log(chalk.gray('─'.repeat(55)));

    for (const est of estimates) {
      const cost =
        est.monthlyEstimateUSD !== null
          ? chalk.green(`$${est.monthlyEstimateUSD.toFixed(2)}${t('rendererCostPerMonth')}`)
          : chalk.gray(t('rendererUsageDependent'));
      console.log(`  ${chalk.white(est.resourceId.padEnd(30))} ${cost}`);
      console.log(`    ${chalk.gray(est.note)}`);
    }

    const total = CostEstimator.totalEstimate(estimates);
    console.log(chalk.gray('─'.repeat(55)));
    console.log(
      `  ${chalk.bold.white(t('rendererCostTotal'))} ${chalk.bold.green(
        `$${total.total.toFixed(2)}${t('rendererCostTotalValue')}`
      )}`
    );
    if (total.hasUnknown) {
      console.log(
        chalk.gray(`  ${t('rendererCostNotIncluded')}`)
      );
    }
    console.log(
      chalk.gray(`  ${t('rendererCostDisclaimer')}`)
    );
    console.log('');
  }

  /**
   * 検証警告を表示
   */
  static renderWarnings(warnings: ValidationWarning[]): void {
    const errors = warnings.filter((w) => w.severity === 'error');
    const warns = warnings.filter((w) => w.severity === 'warning');
    const infos = warnings.filter((w) => w.severity === 'info');

    console.log(
      chalk.bold.yellow(
        `[Validate] ${t('rendererValidationTitle', errors.length, warns.length, infos.length)}`
      )
    );
    console.log(chalk.gray('─'.repeat(55)));

    for (const w of errors) {
      console.log(
        `  ${chalk.red('[ERROR]')} ${chalk.white(w.resourceId)} ${chalk.gray(
          `(${w.resourceType})`
        )}`
      );
      console.log(`    ${chalk.red(w.message)}`);
      if (w.recommendation) {
        console.log(`    ${chalk.gray('→ ' + w.recommendation)}`);
      }
    }

    for (const w of warns) {
      console.log(
        `  ${chalk.yellow('[WARN]')} ${chalk.white(w.resourceId)} ${chalk.gray(
          `(${w.resourceType})`
        )}`
      );
      console.log(`    ${chalk.yellow(w.message)}`);
      if (w.recommendation) {
        console.log(`    ${chalk.gray('→ ' + w.recommendation)}`);
      }
    }

    for (const w of infos) {
      console.log(
        `  ${chalk.blue('[INFO]')} ${chalk.white(w.resourceId)} ${chalk.gray(
          `(${w.resourceType})`
        )}`
      );
      console.log(`    ${chalk.blue(w.message)}`);
      if (w.recommendation) {
        console.log(`    ${chalk.gray('→ ' + w.recommendation)}`);
      }
    }

    console.log('');
  }

  /**
   * 差分を表示
   */
  static renderDiff(diff: DiffResult): void {
    console.log('');
    console.log(chalk.bold.cyan(`[Diff] ${t('rendererDiffTitle')}`));
    console.log(chalk.gray('─'.repeat(55)));

    if (diff.added.length === 0 && diff.removed.length === 0 && diff.modified.length === 0) {
      console.log(chalk.green(`  ${t('rendererNoChanges')}`));
      console.log('');
      return;
    }

    if (diff.added.length > 0) {
      console.log(chalk.bold.green(`  [+] ${t('rendererAdded', diff.added.length)}`));
      for (const r of diff.added) {
        console.log(
          `    ${chalk.green('+')} ${r.logicalId} ${chalk.gray(`(${r.type})`)}`
        );
      }
    }

    if (diff.removed.length > 0) {
      console.log(chalk.bold.red(`  [-] ${t('rendererRemoved', diff.removed.length)}`));
      for (const r of diff.removed) {
        console.log(
          `    ${chalk.red('-')} ${r.logicalId} ${chalk.gray(`(${r.type})`)}`
        );
      }
    }

    if (diff.modified.length > 0) {
      console.log(chalk.bold.yellow(`  [~] ${t('rendererModified', diff.modified.length)}`));
      for (const mod of diff.modified) {
        console.log(
          `    ${chalk.yellow('~')} ${mod.logicalId} ${chalk.gray(
            `(${mod.type})`
          )}`
        );
        for (const change of mod.changes) {
          console.log(`      ${chalk.gray(change.path)}`);
          if (change.oldValue !== undefined) {
            console.log(
              `        ${chalk.red('- ' + JSON.stringify(change.oldValue))}`
            );
          }
          if (change.newValue !== undefined) {
            console.log(
              `        ${chalk.green('+ ' + JSON.stringify(change.newValue))}`
            );
          }
        }
      }
    }

    console.log('');
  }
}
