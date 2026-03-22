# AWS CDK Simulator

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)


![Architecture Diagram Sample](images/sample.png)

A pre-deployment simulator for AWS CDK that lets you locally visualize, validate, and estimate costs for your CDK stacks — **without deploying to AWS**.

## Features

- **Architecture Diagram** — Interactive browser-based visualization with VPC/Subnet boundaries, AWS service icons, and dependency arrows
- **Resource Analysis** — Parse and display all resources, parameters, outputs, and dependencies in a tree format
- **Security Validation** — Check against best practices (open security groups, unencrypted storage, wildcard IAM policies, etc.)
- **Cost Estimation** — Monthly cost estimates for major AWS services (us-east-1, on-demand pricing)
- **Template Diff** — Compare two CloudFormation templates side-by-side with color-coded diff
- **Browser Template Switching** — Load and switch between templates directly in the visualization UI
- **File Upload** — Open any local CloudFormation JSON file from your PC directly in the browser

## How It Works

```
CDK Source Code (.ts) → cdk synth → CloudFormation JSON → Simulator (analyze / visualize / validate)
```

The simulator reads **CloudFormation template JSON** files. Generate them from AWS CDK with `cdk synth`, or use existing templates directly.

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd aws-cdk-simulator

# Install dependencies
npm install

# Build
npm run build
```

## Quick Start

> **Note:** If `cdk-simulator` is not in your PATH, use `npx cdk-simulator` or `node dist/cli.js` instead.

### 1. analyze — Resource Analysis (Terminal)

Displays all resources, dependencies, cost estimates, and validation results in the terminal.

```bash
npx cdk-simulator analyze -t examples/01-serverless-rest-api.template.json
```

<details>
<summary>Example Output</summary>

```
Loading template: examples/01-serverless-rest-api.template.json

╔══════════════════════════════════════════════════════╗
║  AWS CDK Simulator - Stack Analysis Results          ║
╚══════════════════════════════════════════════════════╝

[Stack] Stack Overview
───────────────────────────────────────────────────────
  Stack Name:   MyStack
  Resources:    15
  Parameters:   0
  Outputs:      0

[Services] Resources by Service
───────────────────────────────────────────────────────
  [APIGW] ApiGateway              ████████████ 6
  [Lambda] Lambda                 ██████████ 5
  [Logs] Logs                     ████ 2
  [DDB] DynamoDB                  ██ 1
  [IAM] IAM                       ██ 1

[Tree] Resource Tree
───────────────────────────────────────────────────────
  ├── [DDB] DynamoDB
  │    └── ItemsTable (Table)
  │        • BillingMode: PAY_PER_REQUEST
  ├── [Lambda] Lambda
  │    ├── GetItemsFunction (Function)
  │    │     • Runtime: nodejs20.x
  │    │     • Memory: 256MB
  │    │     • Timeout: 30s
    ...

[Deps] Dependencies
───────────────────────────────────────────────────────
  GetItemsFunction ──> LambdaExecutionRole [Implicit: Role]
  GetItemsFunction ──> ItemsTable [Implicit: Environment.Variables.TABLE_NAME]
  ...

[Cost] Monthly Cost Estimate (us-east-1, On-Demand)
───────────────────────────────────────────────────────
  ItemsTable                     Usage-based
  GetItemsFunction               Usage-based
  ...
  Total (fixed): $0.00/mo

No validation warnings
```

</details>

### 2. visualize — Architecture Diagram (Browser)

Starts a local web server and opens an interactive architecture diagram in your browser.

### Starting the Server Without a Template (Direct Browser Usage)

You can start the visualization server without specifying a template. The server will launch with an empty state, and you can load a CloudFormation JSON file directly from the browser.

```bash
# Start with no template (empty state)
npx cdk-simulator visualize
```

After the server starts, open `http://127.0.0.1:3456` in your browser. Then load a template using one of the following methods:

1. **File upload button** — Click the "Open File..." button in the toolbar to select a CloudFormation JSON file from your PC.
2. **Drag & drop** — Drag a `.json` file from your file explorer and drop it onto the browser window.
3. **Template selector** — Choose from the bundled `examples/` templates in the dropdown.

This is useful when you want to quickly inspect arbitrary CloudFormation templates without specifying them on the command line.

### Starting the Server with a Template

```bash
# Start the visualization server
npx cdk-simulator visualize -t examples/sample-webapp.template.json
```

```
Visualization server started in browser:
   http://127.0.0.1:3456

Press Ctrl+C to exit
```

Then open `http://127.0.0.1:3456` in your browser (opens automatically). The diagram includes:

- **Architecture diagram** — SVG with VPC/Subnet boundaries, color-coded service icons, and dependency arrows
- **Sidebar** — Resource list, warnings, and cost breakdown tabs
- **Template selector** — Switch between templates in the `examples/` directory via the dropdown
- **File upload** — Click "Open File..." to load any local CloudFormation JSON file from your PC
- **Detail panel** — Click any resource node to view its properties
- **Zoom controls** — Zoom in/out and fit-to-screen buttons

To change the port:

```bash
npx cdk-simulator visualize -t examples/sample-webapp.template.json -p 8080
```

### 3. validate — Security Validation

Checks the template against security best practices and outputs results to the terminal.

```bash
npx cdk-simulator validate -t examples/sample-webapp.template.json
```

<details>
<summary>Example Output</summary>

```
[Validate] Validation Results (0 errors, 3 warnings, 0 info)
───────────────────────────────────────────────────────
  [WARN] ALBSecurityGroup (AWS::EC2::SecurityGroup)
    Port 443 is open to all IP addresses (0.0.0.0/0)
    → Restrict to the minimum required CIDR range
  [WARN] ALBSecurityGroup (AWS::EC2::SecurityGroup)
    Port 80 is open to all IP addresses (0.0.0.0/0)
    → Restrict to the minimum required CIDR range
  [WARN] AssetsBucket (AWS::S3::Bucket)
    DeletionPolicy is not set for a stateful resource
    → Set to Retain or Snapshot to prevent accidental data loss
```

</details>

Exit code is `1` if any errors are found (useful for CI/CD pipelines).

### 4. diff — Template Comparison

Compares two CloudFormation templates and shows added, removed, and modified resources.

```bash
npx cdk-simulator diff \
  --old examples/01-serverless-rest-api.template.json \
  --new examples/02-static-website-cdn.template.json
```

<details>
<summary>Example Output</summary>

```
[Diff] Template Diff
───────────────────────────────────────────────────────
  [+] Added (11)
    + WebsiteBucket (AWS::S3::Bucket)
    + CloudFrontOAC (AWS::CloudFront::OriginAccessControl)
    + Distribution (AWS::CloudFront::Distribution)
    + HostedZone (AWS::Route53::HostedZone)
    + WAF (AWS::WAFv2::WebACL)
    ...
  [-] Removed (15)
    - ItemsTable (AWS::DynamoDB::Table)
    - LambdaExecutionRole (AWS::IAM::Role)
    - GetItemsFunction (AWS::Lambda::Function)
    - RestApi (AWS::ApiGateway::RestApi)
    ...
```

</details>

## Using with AWS CDK

Generate CloudFormation JSON from your CDK project, then feed it to the simulator:

```bash
# In your CDK project directory
cd my-cdk-app
npx cdk synth

# Run the simulator on the generated template
npx cdk-simulator visualize -t cdk.out/MyStack.template.json
```

### CDK Sample Project

The `cdk-samples/` directory contains example CDK stacks you can experiment with:

| Stack | Architecture |
|---|---|
| `ServerlessApiStack` | API Gateway + Lambda + DynamoDB |
| `StaticWebsiteStack` | S3 + CloudFront |
| `ThreeTierWebAppStack` | VPC + ALB + ECS Fargate + Aurora |

```bash
cd cdk-samples
npm install
npm run build
npx cdk synth --all

# Visualize a generated template
cd ..
npx cdk-simulator visualize -t cdk-samples/cdk.out/ServerlessApiStack.template.json
```

## CLI Reference

```
Usage: cdk-simulator [options] [command]

AWS CDK Pre-deployment Simulator

Options:
  -V, --version              output the version number
  -h, --help                 display help for command

Commands:
  analyze [options] [path]   Analyze and display CDK stack resource configuration
  visualize [options] [path] Visualize resource dependency graph in browser
  validate [options] [path]  Validate security best practices
  diff [options]             Compare two templates
```

### Common Options

| Option | Description | Default |
|---|---|---|
| `-t, --template <path>` | Specify template file directly | — |
| `-s, --stack-name <name>` | Stack name | `MyStack` |
| `-p, --port <number>` | Port number (visualize only) | `3456` |

## Sample Templates

The `examples/` directory includes 14 pre-built CloudFormation templates:

| Template | Architecture |
|---|---|
| `sample-webapp` | VPC + ALB + ECS Fargate + RDS |
| `01-serverless-rest-api` | API Gateway + Lambda + DynamoDB |
| `02-static-website-cdn` | CloudFront + S3 + Route53 + WAF |
| `03-microservices-eks` | EKS + ECR + ALB + Aurora |
| `04-data-lake` | S3 + Glue + Athena + Lake Formation |
| `05-realtime-streaming` | Kinesis + Firehose + Lambda + DynamoDB |
| `06-cicd-pipeline` | CodeCommit + CodeBuild + CodePipeline + ECS |
| `07-multitier-webapp` | CloudFront + ALB + EC2 ASG + RDS + ElastiCache |
| `08-event-driven` | EventBridge + SQS + Lambda + Step Functions |
| `09-fargate-service-mesh` | ECS Fargate + App Mesh + Cloud Map |
| `10-ml-pipeline` | SageMaker + S3 + Lambda + Step Functions |
| `cdk-serverless-api` | (CDK-generated) API Gateway + Lambda + DynamoDB |
| `cdk-static-website` | (CDK-generated) S3 + CloudFront |
| `cdk-three-tier-webapp` | (CDK-generated) VPC + ALB + ECS Fargate + Aurora |

## Security Checks

The validator checks for the following:

| Check | Severity | Description |
|---|---|---|
| Open Security Group | Error / Warning | Ports open to `0.0.0.0/0` |
| S3 Encryption | Warning | Missing bucket encryption |
| S3 Public Access | Warning | Missing public access block |
| IAM Wildcard Actions | Error | `*` action in IAM policies |
| IAM Wildcard Resources | Warning | `*` resource in IAM policies |
| RDS Public Access | Error | Publicly accessible DB instances |
| RDS Encryption | Warning | Missing storage encryption |
| RDS Multi-AZ | Info | Multi-AZ not enabled |
| Lambda Timeout | Info | Default timeout (3s) |
| Lambda Secrets | Error | Sensitive values in environment variables |
| Deletion Policy | Warning | Missing DeletionPolicy on stateful resources |

## Related AWS Tools

| Tool | Purpose |
|---|---|
| `cdk synth` | Generate CloudFormation template |
| `cdk diff` | Diff against deployed stack |
| `cfn-lint` | Template syntax checking |
| `cfn-guard` | Policy-based validation |
| `aws-cdk-lib/assertions` | CDK unit testing |

This simulator complements the above tools by providing **graphical visualization** and **integrated pre-deployment validation**.

## Project Structure

```
aws-cdk-simulator/
├── src/
│   ├── cli.ts          # CLI entry point (commander)
│   ├── parser.ts       # CloudFormation template parser
│   ├── validator.ts    # Security best-practice checks
│   ├── cost.ts         # Cost estimation engine
│   ├── renderer.ts     # Terminal output renderer (chalk)
│   ├── visualizer.ts   # Browser-based architecture diagram (express)
│   ├── diff.ts         # Template diff engine
│   ├── i18n.ts         # Messages
│   ├── types.ts        # TypeScript type definitions
│   └── index.ts        # Module exports
├── examples/           # Sample CloudFormation templates
├── cdk-samples/        # Sample AWS CDK project (3 stacks)
├── dist/               # Compiled JavaScript output
├── package.json
├── tsconfig.json
└── README.md
```

## Tech Stack

- **TypeScript** / **Node.js 18+**
- **Express** — Web server for architecture visualization
- **Commander** — CLI framework
- **Chalk** — Terminal colored output
- **SVG** — Architecture diagrams (no external charting library)

## License

MIT
