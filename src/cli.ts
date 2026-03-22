#!/usr/bin/env node
import { Command } from 'commander';
import * as path from 'path';
import { execSync } from 'child_process';
import { TemplateParser } from './parser';
import { CliRenderer } from './renderer';
import { DiffEngine } from './diff';
import { WebVisualizer } from './visualizer';
import { t } from './i18n';

const program = new Command();

program
  .name('cdk-simulator')
  .description('AWS CDK Pre-deployment Simulator')
  .version('1.0.0');

// ── analyze command ──
program
  .command('analyze')
  .description(t('cliAnalyzeDesc'))
  .argument('[project-path]', t('cliProjectPath'), '.')
  .option('-t, --template <path>', t('cliTemplateOption'))
  .option('-s, --stack-name <name>', t('cliStackNameOption'), 'MyStack')
  .action(async (projectPath: string, options: { template?: string; stackName: string }) => {
    try {
      let template;
      if (options.template) {
        console.log(t('cliLoadingTemplate') + options.template);
        template = TemplateParser.fromTemplateFile(options.template);
      } else {
        const absPath = path.resolve(projectPath);
        console.log(t('cliAnalyzingProject') + absPath);
        const templates = TemplateParser.fromCdkProject(absPath);
        if (templates.length === 0) {
          console.error(t('cliNoTemplatesFound'));
          process.exit(1);
        }
        template = templates[0];
        if (templates.length > 1) {
          console.log(templates.length + t('cliMultipleStacks'));
        }
      }

      const analysis = TemplateParser.analyze(template, options.stackName);
      CliRenderer.renderAnalysis(analysis);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(t('cliError') + msg);
      process.exit(1);
    }
  });

// ── visualize command ──
program
  .command('visualize')
  .description(t('cliVisualizeDesc'))
  .argument('[project-path]', t('cliProjectPath'), '.')
  .option('-t, --template <path>', t('cliTemplateOption'))
  .option('-s, --stack-name <name>', t('cliStackNameOption'), 'MyStack')
  .option('-p, --port <number>', t('cliPortOption'), '3456')
  .action(async (projectPath: string, options: { template?: string; stackName: string; port: string }) => {
    try {
      let analysis;
      if (options.template) {
        const template = TemplateParser.fromTemplateFile(options.template);
        analysis = TemplateParser.analyze(template, options.stackName);
      } else {
        const templates = TemplateParser.fromCdkProject(path.resolve(projectPath));
        if (templates.length > 0) {
          analysis = TemplateParser.analyze(templates[0], options.stackName);
        }
      }

      // If no template found, start with an empty placeholder analysis
      if (!analysis) {
        analysis = {
          stackName: 'Empty',
          description: '',
          resources: [],
          dependencies: [],
          parameters: {},
          outputs: {},
          resourceCountByService: {},
          warnings: [],
        };
      }

      const templatesDir = options.template ? path.dirname(path.resolve(options.template)) : path.resolve('examples');
      const port = await WebVisualizer.start(analysis, parseInt(options.port, 10), templatesDir);

      console.log('');
      console.log(`${t('cliServerStarted')}`);
      console.log(`   http://127.0.0.1:${port}`);
      console.log('');
      console.log(t('cliPressCtrlC'));

      // Open browser using platform-native command
      try {
        const url = `http://127.0.0.1:${port}`;
        if (process.platform === 'win32') {
          execSync(`start "" "${url}"`, { stdio: 'ignore' });
        } else if (process.platform === 'darwin') {
          execSync(`open "${url}"`, { stdio: 'ignore' });
        } else {
          execSync(`xdg-open "${url}"`, { stdio: 'ignore' });
        }
      } catch {
        // continue if open fails
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(t('cliError') + msg);
      process.exit(1);
    }
  });

// ── validate command ──
program
  .command('validate')
  .description(t('cliValidateDesc'))
  .argument('[project-path]', t('cliProjectPath'), '.')
  .option('-t, --template <path>', t('cliTemplateOption'))
  .action(async (projectPath: string, options: { template?: string }) => {
    try {
      let template;
      if (options.template) {
        template = TemplateParser.fromTemplateFile(options.template);
      } else {
        const templates = TemplateParser.fromCdkProject(path.resolve(projectPath));
        if (templates.length === 0) {
          console.error(t('cliNoTemplatesFound'));
          process.exit(1);
        }
        template = templates[0];
      }

      const analysis = TemplateParser.analyze(template);

      if (analysis.warnings.length === 0) {
        console.log(t('cliNoWarnings'));
      } else {
        CliRenderer.renderWarnings(analysis.warnings);
        const errors = analysis.warnings.filter(w => w.severity === 'error');
        if (errors.length > 0) {
          process.exit(1);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(t('cliError') + msg);
      process.exit(1);
    }
  });

// ── diff command ──
program
  .command('diff')
  .description(t('cliDiffDesc'))
  .requiredOption('--old <path>', t('cliOldTemplate'))
  .requiredOption('--new <path>', t('cliNewTemplate'))
  .action(async (options: { old: string; new: string }) => {
    try {
      const oldTemplate = TemplateParser.fromTemplateFile(options.old);
      const newTemplate = TemplateParser.fromTemplateFile(options.new);
      const diff = DiffEngine.compare(oldTemplate, newTemplate);
      CliRenderer.renderDiff(diff);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(t('cliError') + msg);
      process.exit(1);
    }
  });

program.parse();
