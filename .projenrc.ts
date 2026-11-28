import { ProjenCdkConstructLibrary } from '@gammarers/projen-projects';
const project = new ProjenCdkConstructLibrary({
  cdkVersion: '2.272.0',
  name: 'cloudfront-web-acl-composer',
  description: 'CDK construct that composes a CloudFront WAF WebACL with country, managed-rule, and rate-limit rules and optional CloudWatch Logs.',
  keywords: [
    'aws',
    'aws-cdk',
    'cdk',
    'cloudfront',
    'waf',
    'wafv2',
    'webacl',
  ],
  repositoryUrl: 'https://github.com/gammarers-aws-cdk-constructs/cloudfront-web-acl-composer.git',
  releaseToNpm: true,
  npmTrustedPublishing: true,
  devDeps: [
    // my-projen-projects
    '@gammarers/projen-projects@^0.8.0',
  ],
});
project.synth();