import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import {
  CfnTemplate,
  ParsedResource,
  ResourceDependency,
  StackAnalysis,
  CfnResource,
} from './types';
import { Validator } from './validator';
import { t } from './i18n';

/**
 * CDKプロジェクトまたはCloudFormationテンプレートを解析する
 */
export class TemplateParser {
  /**
   * CDKプロジェクトからテンプレートを合成して解析
   */
  static fromCdkProject(projectPath: string): CfnTemplate[] {
    const absPath = path.resolve(projectPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(t('parserProjectNotFound', absPath));
    }

    const cdkOutDir = path.join(absPath, 'cdk.out');

    // cdk.outが無い場合、cdk synthを実行
    if (!fs.existsSync(cdkOutDir)) {
      console.log(t('parserRunningCdkSynth'));
      try {
        execSync('npx cdk synth', {
          cwd: absPath,
          stdio: 'pipe',
          timeout: 120000,
        });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        throw new Error(t('parserCdkSynthFailed', msg));
      }
    }

    // cdk.outからテンプレートファイルを探す
    if (!fs.existsSync(cdkOutDir)) {
      throw new Error(t('parserCdkOutNotFound', cdkOutDir));
    }

    const templateFiles = fs
      .readdirSync(cdkOutDir)
      .filter((f) => f.endsWith('.template.json'));

    if (templateFiles.length === 0) {
      throw new Error(t('parserNoTemplates'));
    }

    return templateFiles.map((file) => {
      const content = fs.readFileSync(path.join(cdkOutDir, file), 'utf-8');
      return JSON.parse(content) as CfnTemplate;
    });
  }

  /**
   * テンプレートファイルを直接読み込み
   */
  static fromTemplateFile(templatePath: string): CfnTemplate {
    const absPath = path.resolve(templatePath);
    if (!fs.existsSync(absPath)) {
      throw new Error(t('parserTemplateNotFound', absPath));
    }
    const content = fs.readFileSync(absPath, 'utf-8');
    return JSON.parse(content) as CfnTemplate;
  }

  /**
   * テンプレートを解析してStackAnalysisを生成
   */
  static analyze(template: CfnTemplate, stackName = 'Stack'): StackAnalysis {
    const resources = this.parseResources(template);
    const dependencies = this.extractDependencies(template);
    const resourceCountByService: Record<string, number> = {};

    for (const r of resources) {
      resourceCountByService[r.service] =
        (resourceCountByService[r.service] || 0) + 1;
    }

    const warnings = Validator.validate(template);

    return {
      stackName,
      description: template.Description || '',
      resources,
      dependencies,
      parameters: template.Parameters || {},
      outputs: template.Outputs || {},
      resourceCountByService,
      warnings,
    };
  }

  /**
   * リソースを解析
   */
  private static parseResources(template: CfnTemplate): ParsedResource[] {
    const resources: ParsedResource[] = [];

    for (const [logicalId, resource] of Object.entries(
      template.Resources || {}
    )) {
      const [service, resourceType] = this.parseResourceType(resource.Type);
      const dependsOn = this.normalizeDependsOn(resource.DependsOn);

      resources.push({
        logicalId,
        type: resource.Type,
        service,
        resourceType,
        properties: (resource.Properties || {}) as Record<string, unknown>,
        dependsOn,
        conditions: resource.Condition ? [resource.Condition] : [],
        deletionPolicy: resource.DeletionPolicy || 'Delete',
        metadata: (resource.Metadata || {}) as Record<string, unknown>,
      });
    }

    return resources;
  }

  /**
   * リソースタイプをサービス名とリソース名に分割
   */
  private static parseResourceType(type: string): [string, string] {
    // AWS::S3::Bucket -> ["S3", "Bucket"]
    const parts = type.split('::');
    if (parts.length >= 3) {
      return [parts[1], parts.slice(2).join('::')];
    }
    return [type, type];
  }

  /**
   * DependsOnを配列に正規化
   */
  private static normalizeDependsOn(
    dependsOn?: string | string[]
  ): string[] {
    if (!dependsOn) return [];
    return Array.isArray(dependsOn) ? dependsOn : [dependsOn];
  }

  /**
   * リソース間の依存関係を抽出
   */
  private static extractDependencies(
    template: CfnTemplate
  ): ResourceDependency[] {
    const deps: ResourceDependency[] = [];
    const resourceIds = new Set(Object.keys(template.Resources || {}));

    for (const [logicalId, resource] of Object.entries(
      template.Resources || {}
    )) {
      // 明示的依存 (DependsOn)
      const explicitDeps = this.normalizeDependsOn(resource.DependsOn);
      for (const dep of explicitDeps) {
        deps.push({
          source: logicalId,
          target: dep,
          type: 'explicit',
        });
      }

      // 暗黙的依存 (Ref, Fn::GetAtt)
      const implicitDeps = this.findReferences(
        resource.Properties || {},
        resourceIds
      );
      for (const ref of implicitDeps) {
        if (ref.target !== logicalId) {
          deps.push({
            source: logicalId,
            target: ref.target,
            type: 'implicit',
            reference: ref.path,
          });
        }
      }
    }

    return deps;
  }

  /**
   * プロパティ内のRef/GetAttを再帰的に探索
   */
  private static findReferences(
    obj: unknown,
    resourceIds: Set<string>,
    currentPath = ''
  ): { target: string; path: string }[] {
    const refs: { target: string; path: string }[] = [];

    if (obj === null || obj === undefined) return refs;

    if (Array.isArray(obj)) {
      obj.forEach((item, i) => {
        refs.push(
          ...this.findReferences(item, resourceIds, `${currentPath}[${i}]`)
        );
      });
      return refs;
    }

    if (typeof obj === 'object') {
      const record = obj as Record<string, unknown>;

      // Ref
      if ('Ref' in record && typeof record.Ref === 'string') {
        if (resourceIds.has(record.Ref)) {
          refs.push({ target: record.Ref, path: currentPath });
        }
      }

      // Fn::GetAtt
      if ('Fn::GetAtt' in record) {
        const getAtt = record['Fn::GetAtt'];
        let targetId: string | undefined;
        if (Array.isArray(getAtt) && getAtt.length >= 1) {
          targetId = String(getAtt[0]);
        } else if (typeof getAtt === 'string') {
          targetId = getAtt.split('.')[0];
        }
        if (targetId && resourceIds.has(targetId)) {
          refs.push({ target: targetId, path: currentPath });
        }
      }

      // Fn::Sub内の ${xxx} 参照
      if ('Fn::Sub' in record) {
        const sub = record['Fn::Sub'];
        const template = typeof sub === 'string' ? sub : Array.isArray(sub) ? String(sub[0]) : '';
        const regex = /\$\{([^!][^}]*?)(?:\.[^}]*)?\}/g;
        let match;
        while ((match = regex.exec(template)) !== null) {
          const refName = match[1];
          if (resourceIds.has(refName)) {
            refs.push({ target: refName, path: `${currentPath}(Fn::Sub)` });
          }
        }
      }

      // 再帰的に探索
      for (const [key, value] of Object.entries(record)) {
        if (key !== 'Ref' && key !== 'Fn::GetAtt' && key !== 'Fn::Sub') {
          const newPath = currentPath ? `${currentPath}.${key}` : key;
          refs.push(...this.findReferences(value, resourceIds, newPath));
        }
      }
    }

    return refs;
  }
}
