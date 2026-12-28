# CloudFront Web ACL Composer (CDK v2)

[![npm version](https://img.shields.io/npm/v/cloudfront-web-acl-composer?style=flat-square)](https://www.npmjs.com/package/cloudfront-web-acl-composer)
[![license](https://img.shields.io/npm/l/cloudfront-web-acl-composer?style=flat-square)](https://www.npmjs.com/package/cloudfront-web-acl-composer)
[![Node.js](https://img.shields.io/node/v/cloudfront-web-acl-composer?style=flat-square)](https://www.npmjs.com/package/cloudfront-web-acl-composer)
[![build](https://img.shields.io/github/actions/workflow/status/gammarers-aws-cdk-constructs/cloudfront-web-acl-composer/build.yml?label=build&style=flat-square)](https://github.com/gammarers-aws-cdk-constructs/cloudfront-web-acl-composer/actions/workflows/build.yml)

[![View on Construct Hub](https://constructs.dev/badge?package=cloudfront-web-acl-composer)](https://constructs.dev/packages/cloudfront-web-acl-composer)

Composes a CloudFront WAF WebACL for a distribution. You choose a country allow list, AWS managed rule groups, a per-IP rate limit, and optional CloudWatch Logs that drop the query string and credential headers.

## Features

- Block requests from countries outside an allow list
- Run AWS managed rule groups, and keep chosen URI prefixes out of a group
- Block an IP that exceeds a request limit over five minutes
- Add your own rules at priorities you choose
- Override the priorities of the built-in rules
- Override the action of one rule inside a managed rule group
- Send request logs to CloudWatch Logs and redact the query string and credential headers

## How it works

The WebACL scope is `CLOUDFRONT` and the default action is allow. Create the construct in a stack in us-east-1. Requests are evaluated in this order:

1. When `allowedCountryCodes` lists one or more countries, requests from every other country are blocked.
2. Each managed rule group runs in the order you pass, with `overrideAction` set to `none`. A URI path that starts with one of that group's `excludedUriPrefixes` is not evaluated by the group. The path is lowercased before the comparison, so pass lowercase prefixes. Several prefixes are combined with OR and then negated.
3. When `rateLimitPer5Min` is set, an IP that sends more than that many requests is blocked. The window is five minutes and is not configurable via props today.
4. `additionalRules` keep the priorities you set.

Default priorities are 5 for the country rule, 10 for the first managed group, then steps of 10. The rate limit uses 40 when that priority is free, and otherwise the next step after the last managed group. `builtinRulePriority` changes those values. Construction throws when two rules use the same priority, and the error names both rules and the shared priority.

Each built-in rule and the WebACL publish CloudWatch metrics and sampled requests. Rule names and metric names stay the same when the construct id changes.

When `logging` is set, a CloudWatch log group receives the requests. The logging configuration depends on a resource policy that allows `delivery.logs.amazonaws.com` to create a log stream and put log events for this account and a logs source ARN. By default the query string and the headers `authorization`, `x-id-token`, `x-api-key`, and `x-amz-security-token` are removed. The log group is kept after a successful create and removed if that first create rolls back.

Omitting `allowedCountryCodes` or passing an empty list skips the country rule. Omitting `rateLimitPer5Min` skips the rate limit. Omitting `logging` skips the log group, the resource policy, and the logging configuration.

## Installation

### npm

```bash
npm install cloudfront-web-acl-composer
```

### yarn

```bash
yarn add cloudfront-web-acl-composer
```

### pnpm

```bash
pnpm add cloudfront-web-acl-composer
```

## Usage

### Minimal deployable app

```typescript
import { App, Stack } from 'aws-cdk-lib';
import { CloudFrontWebAclComposer } from 'cloudfront-web-acl-composer';

const app = new App();
const stack = new Stack(app, 'CloudFrontWebAcl', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});

new CloudFrontWebAclComposer(stack, 'WebAcl', {
  metricName: 'Site',
});

app.synth();
```

Deploy checklist:

1. Install this package and peers (`aws-cdk-lib`, `constructs`) in your CDK app.
2. Deploy from us-east-1. A CloudFront WebACL is created only in that region, so `CDK_DEFAULT_REGION` must be `us-east-1`.
3. From the CDK app: `npx cdk deploy CloudFrontWebAcl`

### File transfer

This is the same layout used for a file-transfer distribution: allow Japan, run the common and known-bad-inputs managed rule groups, rate limit each IP, keep `/upload/` out of the common rule group, and drop credential headers from the logs. Set `webAclId` to the WebACL ARN. This package does not create the distribution.

```typescript
import { App, Stack } from 'aws-cdk-lib';
import { Distribution, ViewerProtocolPolicy } from 'aws-cdk-lib/aws-cloudfront';
import { HttpOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { CloudFrontWebAclComposer } from 'cloudfront-web-acl-composer';

const app = new App();
const stack = new Stack(app, 'FileTransfer', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});

const composer = new CloudFrontWebAclComposer(stack, 'WebAcl', {
  metricName: 'FileTransfer',
  allowedCountryCodes: ['JP'],
  managedRuleGroups: [
    {
      name: 'AWSManagedRulesCommonRuleSet',
      excludedUriPrefixes: ['/upload/'],
    },
    {
      name: 'AWSManagedRulesKnownBadInputsRuleSet',
    },
  ],
  rateLimitPer5Min: 1000,
  logging: {
    logGroupName: 'aws-waf-logs-file-transfer',
    redactedHeaders: [
      'authorization',
      'x-id-token',
      'x-api-key',
      'x-amz-security-token',
    ],
  },
});

new Distribution(stack, 'Distribution', {
  defaultBehavior: {
    origin: new HttpOrigin('origin.example.com'),
    viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
  },
  webAclId: composer.webAclArn,
});

app.synth();
```

## Options

### CloudFrontWebAclComposerProps

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `metricName` | `string` | Yes | CloudWatch metric name for the WebACL. |
| `description` | `string` | No | WebACL description. |
| `allowedCountryCodes` | `string[]` | No | Countries that are allowed through. Every other country is blocked. Omit this, or pass an empty list, to skip the country rule. |
| `managedRuleGroups` | `ManagedRuleGroupOption[]` | No | Managed rule groups, in evaluation order. |
| `rateLimitPer5Min` | `number` | No | Maximum requests from one IP in five minutes. Values below 10 are rejected. Omit this to skip the rate limit. |
| `additionalRules` | `CfnWebACL.RuleProperty[]` | No | Extra rules. You set each priority. |
| `builtinRulePriority` | `BuiltinRulePriorityOption` | No | Priorities for the built-in rules. |
| `logging` | `WebAclLoggingOption` | No | CloudWatch Logs for this WebACL. Omit this to skip logging. |

### ManagedRuleGroupOption

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `name` | `string` | Yes | Managed rule group name, for example `AWSManagedRulesCommonRuleSet`. |
| `vendorName` | `string` | No | Rule group vendor. Default `AWS`. |
| `excludedUriPrefixes` | `string[]` | No | URI prefixes kept out of this group. Pass them in lowercase. |
| `ruleActionOverrides` | `CfnWebACL.RuleActionOverrideProperty[]` | No | Action overrides for individual rules in the group. |

### BuiltinRulePriorityOption

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `country` | `number` | No | Priority of the country rule. Default `5`. |
| `managedStart` | `number` | No | Priority of the first managed rule group. Default `10`. |
| `managedInterval` | `number` | No | Priority step between managed rule groups. Default `10`. |
| `rateLimit` | `number` | No | Priority of the rate limit rule. Default `40` when that priority is free; otherwise the next step after the last managed group. |

### WebAclLoggingOption

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `logGroupName` | `string` | No | Log group name. It must start with `aws-waf-logs-`. When omitted, a name that starts with `aws-waf-logs-` is generated. |
| `retention` | `RetentionDays` | No | How long log events are kept. When omitted, the log group default is used. |
| `removalPolicy` | `RemovalPolicy` | No | Removal policy for the log group. Default `RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE`. |
| `redactedHeaders` | `string[]` | No | Header names to remove from the logs, in lowercase. Replaces the default list: `authorization`, `x-id-token`, `x-api-key`, and `x-amz-security-token`. |
| `redactQueryString` | `boolean` | No | Remove the query string from the logs. Default `true`. |

## API

See [API.md](API.md).

## Requirements

- Node.js >= 20.0.0
- aws-cdk-lib ^2.272.0
- constructs ^10.5.1

## Notes

- Place the construct in a stack whose region is us-east-1. CloudFront WebACLs are created only in that region. Construction throws when the resolved region is somewhere else.
- A managed rule group can match a file name or a file extension in the URI and block a legitimate upload. Limit `excludedUriPrefixes` to the paths you choose, so the rest of the site stays covered by the rule group.
- A log group name that you set must start with `aws-waf-logs-`. When `logGroupName` is omitted, a name that starts with `aws-waf-logs-` is generated. WAF does not deliver to a CloudWatch log group with another name.

## Troubleshooting

- No log group in the template: `logging` was omitted. The log group, resource policy, and logging configuration are created only when `logging` is set.
- Construction throws before deploy when the resolved region is not us-east-1, `rateLimitPer5Min` is below 10 or not an integer, `logGroupName` does not start with `aws-waf-logs-`, or two rules share a priority.
- After a successful deploy the log group remains when the stack is deleted (`DeletionPolicy` `RetainExceptOnCreate`, `UpdateReplacePolicy` `Retain`). A failed first create still deletes it. Look in that log group for delivered requests. Retention follows `logging.retention`, or the log group default when retention is omitted.

## License

This project is licensed under the Apache-2.0 License.
