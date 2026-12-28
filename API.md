# API Reference <a name="API Reference" id="api-reference"></a>

## Constructs <a name="Constructs" id="Constructs"></a>

### CloudFrontWebAclComposer <a name="CloudFrontWebAclComposer" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer"></a>

- *Implements:* constructs.IConstruct, constructs.IDependable

CloudFront WebACL (scope `CLOUDFRONT`) with country, managed-rule, and rate-limit rules.

Create it in a stack in us-east-1. The default action is allow.
Each built-in rule and the WebACL publish CloudWatch metrics and sampled requests.
When `logging` is set, request logs go to CloudWatch Logs with the query string and credential headers removed.

#### Initializers <a name="Initializers" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.Initializer"></a>

```typescript
import { CloudFrontWebAclComposer } from 'cloudfront-web-acl-composer'

new CloudFrontWebAclComposer(scope: Construct, id: string, props: CloudFrontWebAclComposerProps)
```

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.Initializer.parameter.scope">scope</a></code> | <code>constructs.Construct</code> | Parent construct. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.Initializer.parameter.id">id</a></code> | <code>string</code> | Construct id. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.Initializer.parameter.props">props</a></code> | <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps">CloudFrontWebAclComposerProps</a></code> | WebACL metric name, optional built-in rules, and optional logging. |

---

##### `scope`<sup>Required</sup> <a name="scope" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.Initializer.parameter.scope"></a>

- *Type:* constructs.Construct

Parent construct.

The stack's resolved region must be us-east-1.

---

##### `id`<sup>Required</sup> <a name="id" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.Initializer.parameter.id"></a>

- *Type:* string

Construct id.

Rule names and metric names do not change when this id changes.

---

##### `props`<sup>Required</sup> <a name="props" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.Initializer.parameter.props"></a>

- *Type:* <a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps">CloudFrontWebAclComposerProps</a>

WebACL metric name, optional built-in rules, and optional logging.

---

#### Methods <a name="Methods" id="Methods"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.toString">toString</a></code> | Returns a string representation of this construct. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.with">with</a></code> | Applies one or more mixins to this construct. |

---

##### `toString` <a name="toString" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.toString"></a>

```typescript
public toString(): string
```

Returns a string representation of this construct.

##### `with` <a name="with" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.with"></a>

```typescript
public with(mixins: ...IMixin[]): IConstruct
```

Applies one or more mixins to this construct.

Mixins are applied in order. The list of constructs is captured at the
start of the call, so constructs added by a mixin will not be visited.
Use multiple `with()` calls if subsequent mixins should apply to added
constructs.

###### `mixins`<sup>Required</sup> <a name="mixins" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.with.parameter.mixins"></a>

- *Type:* ...constructs.IMixin[]

The mixins to apply.

---

#### Static Functions <a name="Static Functions" id="Static Functions"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.isConstruct">isConstruct</a></code> | Checks if `x` is a construct. |

---

##### `isConstruct` <a name="isConstruct" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.isConstruct"></a>

```typescript
import { CloudFrontWebAclComposer } from 'cloudfront-web-acl-composer'

CloudFrontWebAclComposer.isConstruct(x: any)
```

Checks if `x` is a construct.

Use this method instead of `instanceof` to properly detect `Construct`
instances, even when the construct library is symlinked.

Explanation: in JavaScript, multiple copies of the `constructs` library on
disk are seen as independent, completely different libraries. As a
consequence, the class `Construct` in each copy of the `constructs` library
is seen as a different class, and an instance of one class will not test as
`instanceof` the other class. `npm install` will not create installations
like this, but users may manually symlink construct libraries together or
use a monorepo tool: in those cases, multiple copies of the `constructs`
library can be accidentally installed, and `instanceof` will behave
unpredictably. It is safest to avoid using `instanceof`, and using
this type-testing method instead.

###### `x`<sup>Required</sup> <a name="x" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.isConstruct.parameter.x"></a>

- *Type:* any

Any object.

---

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.node">node</a></code> | <code>constructs.Node</code> | The tree node. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.webAclArn">webAclArn</a></code> | <code>string</code> | ARN of the WebACL. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.webAclId">webAclId</a></code> | <code>string</code> | ID of the WebACL. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.logGroup">logGroup</a></code> | <code>aws-cdk-lib.aws_logs.ILogGroup</code> | Log group that receives WebACL logs. |

---

##### `node`<sup>Required</sup> <a name="node" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.node"></a>

```typescript
public readonly node: Node;
```

- *Type:* constructs.Node

The tree node.

---

##### `webAclArn`<sup>Required</sup> <a name="webAclArn" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.webAclArn"></a>

```typescript
public readonly webAclArn: string;
```

- *Type:* string

ARN of the WebACL.

Set this on a distribution as `webAclId`.

---

##### `webAclId`<sup>Required</sup> <a name="webAclId" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.webAclId"></a>

```typescript
public readonly webAclId: string;
```

- *Type:* string

ID of the WebACL.

---

##### `logGroup`<sup>Optional</sup> <a name="logGroup" id="cloudfront-web-acl-composer.CloudFrontWebAclComposer.property.logGroup"></a>

```typescript
public readonly logGroup: ILogGroup;
```

- *Type:* aws-cdk-lib.aws_logs.ILogGroup

Log group that receives WebACL logs.

Present only when `logging` is set.

---


## Structs <a name="Structs" id="Structs"></a>

### BuiltinRulePriorityOption <a name="BuiltinRulePriorityOption" id="cloudfront-web-acl-composer.BuiltinRulePriorityOption"></a>

Priorities for the built-in rules.

Evaluation order is the country rule, then managed rule groups, then the rate limit.

#### Initializer <a name="Initializer" id="cloudfront-web-acl-composer.BuiltinRulePriorityOption.Initializer"></a>

```typescript
import { BuiltinRulePriorityOption } from 'cloudfront-web-acl-composer'

const builtinRulePriorityOption: BuiltinRulePriorityOption = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.country">country</a></code> | <code>number</code> | Priority of the country rule. |
| <code><a href="#cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.managedInterval">managedInterval</a></code> | <code>number</code> | Priority step between managed rule groups. |
| <code><a href="#cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.managedStart">managedStart</a></code> | <code>number</code> | Priority of the first managed rule group. |
| <code><a href="#cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.rateLimit">rateLimit</a></code> | <code>number</code> | Priority of the rate limit rule. |

---

##### `country`<sup>Optional</sup> <a name="country" id="cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.country"></a>

```typescript
public readonly country: number;
```

- *Type:* number
- *Default:* 5

Priority of the country rule.

---

##### `managedInterval`<sup>Optional</sup> <a name="managedInterval" id="cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.managedInterval"></a>

```typescript
public readonly managedInterval: number;
```

- *Type:* number
- *Default:* 10

Priority step between managed rule groups.

---

##### `managedStart`<sup>Optional</sup> <a name="managedStart" id="cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.managedStart"></a>

```typescript
public readonly managedStart: number;
```

- *Type:* number
- *Default:* 10

Priority of the first managed rule group.

Later groups step by `managedInterval`.

---

##### `rateLimit`<sup>Optional</sup> <a name="rateLimit" id="cloudfront-web-acl-composer.BuiltinRulePriorityOption.property.rateLimit"></a>

```typescript
public readonly rateLimit: number;
```

- *Type:* number
- *Default:* 40 when unused, otherwise the next priority after the last managed rule group

Priority of the rate limit rule.

When omitted, 40 is used if that priority is free. Otherwise the last managed group plus `managedInterval` is used.

---

### CloudFrontWebAclComposerProps <a name="CloudFrontWebAclComposerProps" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps"></a>

Properties of a CloudFront WebACL.

#### Initializer <a name="Initializer" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.Initializer"></a>

```typescript
import { CloudFrontWebAclComposerProps } from 'cloudfront-web-acl-composer'

const cloudFrontWebAclComposerProps: CloudFrontWebAclComposerProps = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.metricName">metricName</a></code> | <code>string</code> | CloudWatch metric name for the WebACL. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.additionalRules">additionalRules</a></code> | <code>aws-cdk-lib.aws_wafv2.CfnWebACL.RuleProperty[]</code> | Extra rules. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.allowedCountryCodes">allowedCountryCodes</a></code> | <code>string[]</code> | Country codes that are allowed through. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.builtinRulePriority">builtinRulePriority</a></code> | <code><a href="#cloudfront-web-acl-composer.BuiltinRulePriorityOption">BuiltinRulePriorityOption</a></code> | Overrides for built-in rule priorities. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.description">description</a></code> | <code>string</code> | WebACL description. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.logging">logging</a></code> | <code><a href="#cloudfront-web-acl-composer.WebAclLoggingOption">WebAclLoggingOption</a></code> | CloudWatch Logs for this WebACL. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.managedRuleGroups">managedRuleGroups</a></code> | <code><a href="#cloudfront-web-acl-composer.ManagedRuleGroupOption">ManagedRuleGroupOption</a>[]</code> | Managed rule groups, in the order they should be evaluated. |
| <code><a href="#cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.rateLimitPer5Min">rateLimitPer5Min</a></code> | <code>number</code> | Maximum requests from one IP in a 5 minute window. |

---

##### `metricName`<sup>Required</sup> <a name="metricName" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.metricName"></a>

```typescript
public readonly metricName: string;
```

- *Type:* string

CloudWatch metric name for the WebACL.

Rule metric names are chosen separately and stay stable.

---

##### `additionalRules`<sup>Optional</sup> <a name="additionalRules" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.additionalRules"></a>

```typescript
public readonly additionalRules: RuleProperty[];
```

- *Type:* aws-cdk-lib.aws_wafv2.CfnWebACL.RuleProperty[]

Extra rules.

The caller chooses each priority.

---

##### `allowedCountryCodes`<sup>Optional</sup> <a name="allowedCountryCodes" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.allowedCountryCodes"></a>

```typescript
public readonly allowedCountryCodes: string[];
```

- *Type:* string[]

Country codes that are allowed through.

Every other country is blocked.
Omit this, or pass an empty list, to skip the country rule.

---

##### `builtinRulePriority`<sup>Optional</sup> <a name="builtinRulePriority" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.builtinRulePriority"></a>

```typescript
public readonly builtinRulePriority: BuiltinRulePriorityOption;
```

- *Type:* <a href="#cloudfront-web-acl-composer.BuiltinRulePriorityOption">BuiltinRulePriorityOption</a>

Overrides for built-in rule priorities.

---

##### `description`<sup>Optional</sup> <a name="description" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.description"></a>

```typescript
public readonly description: string;
```

- *Type:* string

WebACL description.

---

##### `logging`<sup>Optional</sup> <a name="logging" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.logging"></a>

```typescript
public readonly logging: WebAclLoggingOption;
```

- *Type:* <a href="#cloudfront-web-acl-composer.WebAclLoggingOption">WebAclLoggingOption</a>

CloudWatch Logs for this WebACL.

Omit this to skip the log group, its resource policy, and the logging configuration.

---

##### `managedRuleGroups`<sup>Optional</sup> <a name="managedRuleGroups" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.managedRuleGroups"></a>

```typescript
public readonly managedRuleGroups: ManagedRuleGroupOption[];
```

- *Type:* <a href="#cloudfront-web-acl-composer.ManagedRuleGroupOption">ManagedRuleGroupOption</a>[]

Managed rule groups, in the order they should be evaluated.

---

##### `rateLimitPer5Min`<sup>Optional</sup> <a name="rateLimitPer5Min" id="cloudfront-web-acl-composer.CloudFrontWebAclComposerProps.property.rateLimitPer5Min"></a>

```typescript
public readonly rateLimitPer5Min: number;
```

- *Type:* number

Maximum requests from one IP in a 5 minute window.

Omit this to skip the rate limit rule. Values below 10 are rejected.

---

### ManagedRuleGroupOption <a name="ManagedRuleGroupOption" id="cloudfront-web-acl-composer.ManagedRuleGroupOption"></a>

One AWS managed rule group inserted in the order given by the caller.

#### Initializer <a name="Initializer" id="cloudfront-web-acl-composer.ManagedRuleGroupOption.Initializer"></a>

```typescript
import { ManagedRuleGroupOption } from 'cloudfront-web-acl-composer'

const managedRuleGroupOption: ManagedRuleGroupOption = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cloudfront-web-acl-composer.ManagedRuleGroupOption.property.name">name</a></code> | <code>string</code> | Managed rule group name, for example `AWSManagedRulesCommonRuleSet`. |
| <code><a href="#cloudfront-web-acl-composer.ManagedRuleGroupOption.property.excludedUriPrefixes">excludedUriPrefixes</a></code> | <code>string[]</code> | URI path prefixes to keep out of this rule group. |
| <code><a href="#cloudfront-web-acl-composer.ManagedRuleGroupOption.property.ruleActionOverrides">ruleActionOverrides</a></code> | <code>aws-cdk-lib.aws_wafv2.CfnWebACL.RuleActionOverrideProperty[]</code> | Per-rule action overrides, for example to count a single managed rule. |
| <code><a href="#cloudfront-web-acl-composer.ManagedRuleGroupOption.property.vendorName">vendorName</a></code> | <code>string</code> | Rule group vendor. |

---

##### `name`<sup>Required</sup> <a name="name" id="cloudfront-web-acl-composer.ManagedRuleGroupOption.property.name"></a>

```typescript
public readonly name: string;
```

- *Type:* string

Managed rule group name, for example `AWSManagedRulesCommonRuleSet`.

---

##### `excludedUriPrefixes`<sup>Optional</sup> <a name="excludedUriPrefixes" id="cloudfront-web-acl-composer.ManagedRuleGroupOption.property.excludedUriPrefixes"></a>

```typescript
public readonly excludedUriPrefixes: string[];
```

- *Type:* string[]

URI path prefixes to keep out of this rule group.

Matching uses `STARTS_WITH` after a `LOWERCASE` transformation on the URI path, so pass lowercase prefixes.

---

##### `ruleActionOverrides`<sup>Optional</sup> <a name="ruleActionOverrides" id="cloudfront-web-acl-composer.ManagedRuleGroupOption.property.ruleActionOverrides"></a>

```typescript
public readonly ruleActionOverrides: RuleActionOverrideProperty[];
```

- *Type:* aws-cdk-lib.aws_wafv2.CfnWebACL.RuleActionOverrideProperty[]

Per-rule action overrides, for example to count a single managed rule.

---

##### `vendorName`<sup>Optional</sup> <a name="vendorName" id="cloudfront-web-acl-composer.ManagedRuleGroupOption.property.vendorName"></a>

```typescript
public readonly vendorName: string;
```

- *Type:* string
- *Default:* AWS

Rule group vendor.

---

### WebAclLoggingOption <a name="WebAclLoggingOption" id="cloudfront-web-acl-composer.WebAclLoggingOption"></a>

CloudWatch Logs destination for WebACL logs.

The fields stay specific to CloudWatch Logs so a later destination can be added beside them.

#### Initializer <a name="Initializer" id="cloudfront-web-acl-composer.WebAclLoggingOption.Initializer"></a>

```typescript
import { WebAclLoggingOption } from 'cloudfront-web-acl-composer'

const webAclLoggingOption: WebAclLoggingOption = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#cloudfront-web-acl-composer.WebAclLoggingOption.property.logGroupName">logGroupName</a></code> | <code>string</code> | Log group name. |
| <code><a href="#cloudfront-web-acl-composer.WebAclLoggingOption.property.redactedHeaders">redactedHeaders</a></code> | <code>string[]</code> | Header names to remove from the logs. |
| <code><a href="#cloudfront-web-acl-composer.WebAclLoggingOption.property.redactQueryString">redactQueryString</a></code> | <code>boolean</code> | Remove the query string from the logs. |
| <code><a href="#cloudfront-web-acl-composer.WebAclLoggingOption.property.removalPolicy">removalPolicy</a></code> | <code>aws-cdk-lib.RemovalPolicy</code> | What happens to the log group when the stack is deleted or the group is replaced. |
| <code><a href="#cloudfront-web-acl-composer.WebAclLoggingOption.property.retention">retention</a></code> | <code>aws-cdk-lib.aws_logs.RetentionDays</code> | How long log events are kept. |

---

##### `logGroupName`<sup>Optional</sup> <a name="logGroupName" id="cloudfront-web-acl-composer.WebAclLoggingOption.property.logGroupName"></a>

```typescript
public readonly logGroupName: string;
```

- *Type:* string
- *Default:* a generated name that starts with aws-waf-logs-

Log group name.

It must start with `aws-waf-logs-`.

---

##### `redactedHeaders`<sup>Optional</sup> <a name="redactedHeaders" id="cloudfront-web-acl-composer.WebAclLoggingOption.property.redactedHeaders"></a>

```typescript
public readonly redactedHeaders: string[];
```

- *Type:* string[]
- *Default:* authorization, x-id-token, x-api-key, and x-amz-security-token

Header names to remove from the logs.

Pass them in lowercase.
Replaces the default header list.

---

##### `redactQueryString`<sup>Optional</sup> <a name="redactQueryString" id="cloudfront-web-acl-composer.WebAclLoggingOption.property.redactQueryString"></a>

```typescript
public readonly redactQueryString: boolean;
```

- *Type:* boolean
- *Default:* true

Remove the query string from the logs.

---

##### `removalPolicy`<sup>Optional</sup> <a name="removalPolicy" id="cloudfront-web-acl-composer.WebAclLoggingOption.property.removalPolicy"></a>

```typescript
public readonly removalPolicy: RemovalPolicy;
```

- *Type:* aws-cdk-lib.RemovalPolicy
- *Default:* RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE

What happens to the log group when the stack is deleted or the group is replaced.

---

##### `retention`<sup>Optional</sup> <a name="retention" id="cloudfront-web-acl-composer.WebAclLoggingOption.property.retention"></a>

```typescript
public readonly retention: RetentionDays;
```

- *Type:* aws-cdk-lib.aws_logs.RetentionDays
- *Default:* the log group default

How long log events are kept.

---



