#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { ServerlessApiStack } from '../lib/01-serverless-api-stack';
import { StaticWebsiteStack } from '../lib/02-static-website-stack';
import { ThreeTierWebAppStack } from '../lib/03-three-tier-webapp-stack';

const app = new cdk.App();

// サンプル1: サーバーレスREST API (API Gateway + Lambda + DynamoDB)
new ServerlessApiStack(app, 'ServerlessApiStack');

// サンプル2: 静的Webサイト + CDN (S3 + CloudFront)
new StaticWebsiteStack(app, 'StaticWebsiteStack');

// サンプル3: 3層Webアプリケーション (VPC + ALB + ECS Fargate + RDS)
new ThreeTierWebAppStack(app, 'ThreeTierWebAppStack');
