import {
  CfnTemplate,
  DiffResult,
  ParsedResource,
  PropertyChange,
  ResourceModification,
} from './types';
import { TemplateParser } from './parser';

/**
 * 2つのCloudFormationテンプレート間の差分を比較
 */
export class DiffEngine {
  /**
   * 2つのテンプレートを比較してDiffResultを返す
   */
  static compare(
    oldTemplate: CfnTemplate,
    newTemplate: CfnTemplate
  ): DiffResult {
    const oldResources = this.buildResourceMap(oldTemplate);
    const newResources = this.buildResourceMap(newTemplate);

    const added: ParsedResource[] = [];
    const removed: ParsedResource[] = [];
    const modified: ResourceModification[] = [];

    // 新規追加されたリソース
    for (const [id, resource] of newResources) {
      if (!oldResources.has(id)) {
        added.push(resource);
      }
    }

    // 削除されたリソース
    for (const [id, resource] of oldResources) {
      if (!newResources.has(id)) {
        removed.push(resource);
      }
    }

    // 変更されたリソース
    for (const [id, newResource] of newResources) {
      const oldResource = oldResources.get(id);
      if (oldResource) {
        const changes = this.compareProperties(
          oldResource.properties,
          newResource.properties
        );
        if (changes.length > 0) {
          modified.push({
            logicalId: id,
            type: newResource.type,
            changes,
          });
        }
      }
    }

    return { added, removed, modified };
  }

  private static buildResourceMap(
    template: CfnTemplate
  ): Map<string, ParsedResource> {
    const analysis = TemplateParser.analyze(template);
    const map = new Map<string, ParsedResource>();
    for (const resource of analysis.resources) {
      map.set(resource.logicalId, resource);
    }
    return map;
  }

  /**
   * プロパティの差分を深く比較
   */
  private static compareProperties(
    oldProps: Record<string, unknown>,
    newProps: Record<string, unknown>,
    path = ''
  ): PropertyChange[] {
    const changes: PropertyChange[] = [];
    const allKeys = new Set([
      ...Object.keys(oldProps),
      ...Object.keys(newProps),
    ]);

    for (const key of allKeys) {
      const currentPath = path ? `${path}.${key}` : key;
      const oldVal = oldProps[key];
      const newVal = newProps[key];

      if (oldVal === undefined && newVal !== undefined) {
        changes.push({ path: currentPath, oldValue: undefined, newValue: newVal });
      } else if (oldVal !== undefined && newVal === undefined) {
        changes.push({ path: currentPath, oldValue: oldVal, newValue: undefined });
      } else if (
        typeof oldVal === 'object' &&
        typeof newVal === 'object' &&
        oldVal !== null &&
        newVal !== null &&
        !Array.isArray(oldVal) &&
        !Array.isArray(newVal)
      ) {
        changes.push(
          ...this.compareProperties(
            oldVal as Record<string, unknown>,
            newVal as Record<string, unknown>,
            currentPath
          )
        );
      } else if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        changes.push({ path: currentPath, oldValue: oldVal, newValue: newVal });
      }
    }

    return changes;
  }
}
