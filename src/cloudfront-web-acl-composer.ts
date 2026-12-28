import { Names, RemovalPolicy, Stack, Token } from 'aws-cdk-lib';
import { PolicyStatement, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { LogGroup, type ILogGroup, type RetentionDays } from 'aws-cdk-lib/aws-logs';
import { CfnLoggingConfiguration, CfnWebACL } from 'aws-cdk-lib/aws-wafv2';
import { Construct } from 'constructs';

/** Lowest limit a WAF rate-based rule accepts. */
const MIN_WAF_RATE_LIMIT = 10;

/** CloudFront WAF resources are created in this region. */
const CLOUDFRONT_REGION = 'us-east-1';

/** WebACL scope for a CloudFront distribution. */
const WEB_ACL_SCOPE = 'CLOUDFRONT';

/** Vendor used when a managed rule group does not name one. */
const DEFAULT_MANAGED_RULE_VENDOR_NAME = 'AWS';

/** Rate-based aggregation over the request's source IP. */
const RATE_AGGREGATE_KEY_TYPE = 'IP';

/** Stable country-rule name. It does not follow the construct logical id. */
const BLOCK_OUTSIDE_ALLOWED_COUNTRIES_RULE_NAME = 'BlockOutsideAllowedCountries';

/** Stable rate-limit rule name. It does not follow the construct logical id. */
const RATE_LIMIT_RULE_NAME = 'RateLimit';

/**
 * Default priorities for the file-transfer layout: country 5, managed groups 10 and 20, rate limit 40.
 */
const DEFAULT_RULE_PRIORITY = Object.freeze({
  COUNTRY: 5,
  MANAGED_START: 10,
  MANAGED_INTERVAL: 10,
  RATE_LIMIT: 40,
} as const);

/** Positional constraint for an excluded URI prefix. */
const URI_PREFIX_POSITIONAL_CONSTRAINT = 'STARTS_WITH';

/** Text transformation applied to the URI path before comparing an excluded prefix. */
const URI_PREFIX_TEXT_TRANSFORMATION = 'LOWERCASE';

const BUILTIN_PRIORITY_ERROR = 'builtinRulePriority assigns the same priority to more than one built-in rule';
const ADDITIONAL_PRIORITY_REQUIRED_ERROR = 'additionalRules priority is required';
const ADDITIONAL_PRIORITY_DUPLICATE_ERROR = 'additionalRules priority duplicates another rule';
const RATE_LIMIT_ERROR = 'rateLimitPer5Min must be an integer greater than or equal to 10';
const REGION_ERROR = 'CloudFront WebACL must be created in a stack whose resolved region is us-east-1';
const LOG_GROUP_NAME_ERROR = 'logGroupName must start with aws-waf-logs-';

/** WAF accepts a CloudWatch log group only when the name starts with this prefix. */
const WAF_LOG_GROUP_NAME_PREFIX = 'aws-waf-logs-';

/** Service that delivers WAF logs into CloudWatch Logs. */
const LOG_DELIVERY_PRINCIPAL = 'delivery.logs.amazonaws.com';

const LOG_DELIVERY_ACTION = Object.freeze([
  'logs:CreateLogStream',
  'logs:PutLogEvents',
] as const);

/** Source-account condition key on the log-delivery resource policy. */
const LOG_DELIVERY_SOURCE_ACCOUNT = 'aws:SourceAccount';

/** Source-ARN condition key on the log-delivery resource policy. */
const LOG_DELIVERY_SOURCE_ARN = 'aws:SourceArn';

/**
 * Fields removed from WAF logs unless the caller replaces the list.
 * Header names stay lowercase.
 */
const DEFAULT_REDACTED_HEADER = Object.freeze([
  'authorization',
  'x-id-token',
  'x-api-key',
  'x-amz-security-token',
] as const);

/**
 * Priorities for the built-in rules.
 * Evaluation order is the country rule, then managed rule groups, then the rate limit.
 */
export interface BuiltinRulePriorityOption {
  /**
   * Priority of the country rule.
   * @default 5
   */
  readonly country?: number;
  /**
   * Priority of the first managed rule group. Later groups step by `managedInterval`.
   * @default 10
   */
  readonly managedStart?: number;
  /**
   * Priority step between managed rule groups.
   * @default 10
   */
  readonly managedInterval?: number;
  /**
   * Priority of the rate limit rule.
   * When omitted, 40 is used if that priority is free. Otherwise the last managed group plus `managedInterval` is used.
   * @default 40 when unused, otherwise the next priority after the last managed rule group
   */
  readonly rateLimit?: number;
}

/**
 * One AWS managed rule group inserted in the order given by the caller.
 */
export interface ManagedRuleGroupOption {
  /** Managed rule group name, for example `AWSManagedRulesCommonRuleSet`. */
  readonly name: string;
  /**
   * Rule group vendor.
   * @default AWS
   */
  readonly vendorName?: string;
  /**
   * URI path prefixes to keep out of this rule group.
   * Matching uses `STARTS_WITH` after a `LOWERCASE` transformation on the URI path, so pass lowercase prefixes.
   */
  readonly excludedUriPrefixes?: string[];
  /** Per-rule action overrides, for example to count a single managed rule. */
  readonly ruleActionOverrides?: CfnWebACL.RuleActionOverrideProperty[];
}

/**
 * CloudWatch Logs destination for WebACL logs.
 * The fields stay specific to CloudWatch Logs so a later destination can be added beside them.
 */
export interface WebAclLoggingOption {
  /**
   * Log group name. It must start with `aws-waf-logs-`.
   * @default a generated name that starts with aws-waf-logs-
   */
  readonly logGroupName?: string;
  /**
   * How long log events are kept.
   * @default the log group default
   */
  readonly retention?: RetentionDays;
  /**
   * What happens to the log group when the stack is deleted or the group is replaced.
   * @default RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE
   */
  readonly removalPolicy?: RemovalPolicy;
  /**
   * Header names to remove from the logs. Pass them in lowercase.
   * Replaces the default header list.
   * @default authorization, x-id-token, x-api-key, and x-amz-security-token
   */
  readonly redactedHeaders?: string[];
  /**
   * Remove the query string from the logs.
   * @default true
   */
  readonly redactQueryString?: boolean;
}

/**
 * Properties of a CloudFront WebACL.
 */
export interface CloudFrontWebAclComposerProps {
  /** WebACL description. */
  readonly description?: string;
  /** CloudWatch metric name for the WebACL. Rule metric names are chosen separately and stay stable. */
  readonly metricName: string;
  /**
   * Country codes that are allowed through. Every other country is blocked.
   * Omit this, or pass an empty list, to skip the country rule.
   */
  readonly allowedCountryCodes?: string[];
  /** Managed rule groups, in the order they should be evaluated. */
  readonly managedRuleGroups?: ManagedRuleGroupOption[];
  /**
   * Maximum requests from one IP in a 5 minute window.
   * Omit this to skip the rate limit rule. Values below 10 are rejected.
   */
  readonly rateLimitPer5Min?: number;
  /** Extra rules. The caller chooses each priority. */
  readonly additionalRules?: CfnWebACL.RuleProperty[];
  /** Overrides for built-in rule priorities. */
  readonly builtinRulePriority?: BuiltinRulePriorityOption;
  /**
   * CloudWatch Logs for this WebACL.
   * Omit this to skip the log group, its resource policy, and the logging configuration.
   */
  readonly logging?: WebAclLoggingOption;
}

interface ResolvedRulePriority {
  readonly country: number;
  readonly managedStart: number;
  readonly managedInterval: number;
  readonly rateLimit: number | undefined;
}

/**
 * Reject a stack whose region is already known to be outside us-east-1.
 * An unresolved region can still be us-east-1 when the stack is deployed.
 */
const ensureCloudFrontRegion = (region: string): void => {
  if (Token.isUnresolved(region)) {
    return;
  }
  if (region === CLOUDFRONT_REGION) {
    return;
  }
  throw new Error(REGION_ERROR);
};

/**
 * Reject a rate limit WAF will not accept.
 * @throws Error `rateLimitPer5Min` is not an integer greater than or equal to 10.
 */
const ensureRateLimit = (rateLimitPer5Min: number | undefined): void => {
  if (rateLimitPer5Min === undefined) {
    return;
  }
  if (Number.isInteger(rateLimitPer5Min) && rateLimitPer5Min >= MIN_WAF_RATE_LIMIT) {
    return;
  }
  throw new Error(RATE_LIMIT_ERROR);
};

/** Fill omitted built-in priorities from the defaults. Rate limit stays unset so it can follow the last managed group. */
const rulePriority = (option: BuiltinRulePriorityOption | undefined): ResolvedRulePriority => {
  return {
    country: option?.country ?? DEFAULT_RULE_PRIORITY.COUNTRY,
    managedStart: option?.managedStart ?? DEFAULT_RULE_PRIORITY.MANAGED_START,
    managedInterval: option?.managedInterval ?? DEFAULT_RULE_PRIORITY.MANAGED_INTERVAL,
    rateLimit: option?.rateLimit,
  };
};

/**
 * Keep 40 when that priority is free. When a country rule or managed group already uses 40, place the rate limit after the last managed group.
 */
const defaultRateLimitPriority = (
  used: Set<number>,
  managedPriorities: readonly number[],
  managedInterval: number,
  countryPriority: number,
): number => {
  if (!used.has(DEFAULT_RULE_PRIORITY.RATE_LIMIT)) {
    return DEFAULT_RULE_PRIORITY.RATE_LIMIT;
  }
  if (managedPriorities.length === 0) {
    return countryPriority + managedInterval;
  }
  return managedPriorities[managedPriorities.length - 1] + managedInterval;
};

/** Record a built-in priority, rejecting a value already taken by another built-in rule. */
const takePriority = (used: Set<number>, priority: number): void => {
  if (used.has(priority)) {
    throw new Error(BUILTIN_PRIORITY_ERROR);
  }
  used.add(priority);
};

/**
 * Record an additional rule priority.
 * Callers that skip the type still have to send a priority, and it must not repeat one already used.
 */
const takeAdditionalPriority = (used: Set<number>, rule: CfnWebACL.RuleProperty): void => {
  if (rule.priority === undefined) {
    throw new Error(ADDITIONAL_PRIORITY_REQUIRED_ERROR);
  }
  if (used.has(rule.priority)) {
    throw new Error(ADDITIONAL_PRIORITY_DUPLICATE_ERROR);
  }
  used.add(rule.priority);
};

/** Publish CloudWatch metrics and sampled requests for a rule or the WebACL. */
const visibilityConfig = (metricName: string): CfnWebACL.VisibilityConfigProperty => {
  return {
    cloudWatchMetricsEnabled: true,
    metricName,
    sampledRequestsEnabled: true,
  };
};

/**
 * Block countries outside the allow list.
 * The negation lives here so a deny list can replace the statement later.
 */
const countryBlockStatement = (countryCodes: readonly string[]): CfnWebACL.StatementProperty => {
  return {
    notStatement: {
      statement: {
        geoMatchStatement: {
          countryCodes: [...countryCodes],
        },
      },
    },
  };
};

/** Build the country block rule, or skip it when the allow list is omitted or empty. */
const countryBlockRule = (
  countryCodes: readonly string[] | undefined,
  priority: number,
): CfnWebACL.RuleProperty | undefined => {
  if (countryCodes === undefined) {
    return undefined;
  }
  if (countryCodes.length === 0) {
    return undefined;
  }
  return {
    name: BLOCK_OUTSIDE_ALLOWED_COUNTRIES_RULE_NAME,
    priority,
    action: { block: {} },
    statement: countryBlockStatement(countryCodes),
    visibilityConfig: visibilityConfig(BLOCK_OUTSIDE_ALLOWED_COUNTRIES_RULE_NAME),
  };
};

/**
 * Match a URI path prefix. `LOWERCASE` transforms the path, so the prefix itself must already be lowercase.
 */
const uriPrefixMatch = (prefix: string): CfnWebACL.StatementProperty => {
  return {
    byteMatchStatement: {
      searchString: prefix,
      fieldToMatch: { uriPath: {} },
      positionalConstraint: URI_PREFIX_POSITIONAL_CONSTRAINT,
      textTransformations: [
        {
          priority: 0,
          type: URI_PREFIX_TEXT_TRANSFORMATION,
        },
      ],
    },
  };
};

/** One prefix stays a single byte match. Several prefixes are OR-ed so any of them matches. */
const combinedUriMatch = (prefixes: readonly string[]): CfnWebACL.StatementProperty => {
  const [head, ...rest] = prefixes;
  if (rest.length === 0) {
    return uriPrefixMatch(head);
  }
  return {
    orStatement: {
      statements: prefixes.map((prefix) => uriPrefixMatch(prefix)),
    },
  };
};

/**
 * Keep excluded URI prefixes out of a managed rule group.
 * The byte matches are negated, so a request is evaluated only when none of the prefixes match.
 */
const scopeDownStatement = (
  prefixes: readonly string[] | undefined,
): CfnWebACL.StatementProperty | undefined => {
  if (prefixes === undefined) {
    return undefined;
  }
  if (prefixes.length === 0) {
    return undefined;
  }
  return {
    notStatement: {
      statement: combinedUriMatch(prefixes),
    },
  };
};

/** Insert one managed rule group at the given priority, with overrideAction none so the group actions apply. */
const managedRuleGroup = (
  option: ManagedRuleGroupOption,
  priority: number,
): CfnWebACL.RuleProperty => {
  return {
    name: option.name,
    priority,
    overrideAction: { none: {} },
    statement: {
      managedRuleGroupStatement: {
        name: option.name,
        vendorName: option.vendorName ?? DEFAULT_MANAGED_RULE_VENDOR_NAME,
        scopeDownStatement: scopeDownStatement(option.excludedUriPrefixes),
        ruleActionOverrides: option.ruleActionOverrides,
      },
    },
    visibilityConfig: visibilityConfig(option.name),
  };
};

/** Block an IP that exceeds the request limit in the WAF five-minute window. */
const rateLimitRule = (limit: number, priority: number): CfnWebACL.RuleProperty => {
  return {
    name: RATE_LIMIT_RULE_NAME,
    priority,
    action: { block: {} },
    statement: {
      rateBasedStatement: {
        limit,
        aggregateKeyType: RATE_AGGREGATE_KEY_TYPE,
      },
    },
    visibilityConfig: visibilityConfig(RATE_LIMIT_RULE_NAME),
  };
};

/**
 * Country, then managed groups in caller order, then the rate limit, then additional rules.
 * Built-in priorities come from `builtinRulePriority`. Additional rules keep the caller's priority.
 */
const buildRules = (props: CloudFrontWebAclComposerProps): CfnWebACL.RuleProperty[] => {
  const priority = rulePriority(props.builtinRulePriority);
  const used = new Set<number>();
  const rules: CfnWebACL.RuleProperty[] = [];
  const managedPriorities: number[] = [];

  const countryRule = countryBlockRule(props.allowedCountryCodes, priority.country);
  if (countryRule !== undefined) {
    takePriority(used, countryRule.priority);
    rules.push(countryRule);
  }

  for (const [index, option] of (props.managedRuleGroups ?? []).entries()) {
    const managedPriority = priority.managedStart + (index * priority.managedInterval);
    takePriority(used, managedPriority);
    managedPriorities.push(managedPriority);
    rules.push(managedRuleGroup(option, managedPriority));
  }

  if (props.rateLimitPer5Min !== undefined) {
    const rateLimitPriority = priority.rateLimit ?? defaultRateLimitPriority(
      used,
      managedPriorities,
      priority.managedInterval,
      countryRule?.priority ?? priority.country,
    );
    takePriority(used, rateLimitPriority);
    rules.push(rateLimitRule(props.rateLimitPer5Min, rateLimitPriority));
  }

  for (const rule of props.additionalRules ?? []) {
    takeAdditionalPriority(used, rule);
    rules.push(rule);
  }

  return rules;
};

/** Reject a log group name WAF will not deliver to. */
const ensureLogGroupName = (logGroupName: string | undefined): void => {
  if (logGroupName === undefined) {
    return;
  }
  if (logGroupName.startsWith(WAF_LOG_GROUP_NAME_PREFIX)) {
    return;
  }
  throw new Error(LOG_GROUP_NAME_ERROR);
};

/**
 * WAF delivers only to a group whose name starts with `aws-waf-logs-`.
 * CloudFormation auto-naming does not add that prefix, so an omitted name is generated from the composer path.
 */
const resolvedLogGroupName = (scope: Construct, logGroupName: string | undefined): string => {
  if (logGroupName !== undefined) {
    return logGroupName;
  }
  return `${WAF_LOG_GROUP_NAME_PREFIX}${Names.uniqueId(scope).toLowerCase()}`;
};

/**
 * Query string and credential headers are removed unless the caller replaces them.
 * `redactedHeaders` replaces the default header list.
 */
const redactedFields = (
  logging: WebAclLoggingOption,
): CfnLoggingConfiguration.FieldToMatchProperty[] => {
  const fields: CfnLoggingConfiguration.FieldToMatchProperty[] = [];
  if (logging.redactQueryString !== false) {
    fields.push({ queryString: {} });
  }

  const headers = logging.redactedHeaders ?? [...DEFAULT_REDACTED_HEADER];
  for (const headerName of headers) {
    // singleHeader is untyped, so CDK does not rename this key. CloudFormation requires Name.
    fields.push({ singleHeader: { Name: headerName } });
  }
  return fields;
};

/**
 * Allow log delivery from this account into the log group.
 * The source ARN is a logs ARN pattern, so the condition is ArnLike. The account is an exact match.
 */
const deliveryStatement = (scope: Construct, logGroupArn: string): PolicyStatement => {
  const stack = Stack.of(scope);
  return new PolicyStatement({
    principals: [new ServicePrincipal(LOG_DELIVERY_PRINCIPAL)],
    actions: [...LOG_DELIVERY_ACTION],
    resources: [logGroupArn],
    conditions: {
      StringEquals: {
        [LOG_DELIVERY_SOURCE_ACCOUNT]: stack.account,
      },
      ArnLike: {
        [LOG_DELIVERY_SOURCE_ARN]: stack.formatArn({
          service: 'logs',
          resource: '*',
        }),
      },
    },
  });
};

/**
 * Create the log group, allow delivery.logs to write to it, then attach that group to the WebACL.
 * The logging configuration depends on the resource policy so delivery is not attempted before the allow exists.
 * A created log group is kept after a successful deploy and removed if creation rolls back.
 */
const addLogging = (
  scope: Construct,
  webAclArn: string,
  logging: WebAclLoggingOption,
): LogGroup => {
  ensureLogGroupName(logging.logGroupName);

  const logGroup = new LogGroup(scope, 'LogGroup', {
    logGroupName: resolvedLogGroupName(scope, logging.logGroupName),
    retention: logging.retention,
    removalPolicy: logging.removalPolicy ?? RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE,
  });
  const { policyDependable } = logGroup.addToResourcePolicy(deliveryStatement(scope, logGroup.logGroupArn));
  const loggingConfiguration = new CfnLoggingConfiguration(scope, 'Logging', {
    resourceArn: webAclArn,
    logDestinationConfigs: [logGroup.logGroupArn],
    redactedFields: redactedFields(logging),
  });
  // LogGroup.addToResourcePolicy always returns the policy it just attached.
  loggingConfiguration.node.addDependency(policyDependable!);

  return logGroup;
};

/**
 * CloudFront WebACL (scope `CLOUDFRONT`) with country, managed-rule, and rate-limit rules.
 *
 * Create it in a stack in us-east-1. The default action is allow.
 * Each built-in rule and the WebACL publish CloudWatch metrics and sampled requests.
 * When `logging` is set, request logs go to CloudWatch Logs with the query string and credential headers removed.
 */
export class CloudFrontWebAclComposer extends Construct {
  /** ARN of the WebACL. Set this on a distribution as `webAclId`. */
  public readonly webAclArn: string;

  /** ID of the WebACL. */
  public readonly webAclId: string;

  /**
   * Log group that receives WebACL logs.
   * Present only when `logging` is set.
   */
  public readonly logGroup?: ILogGroup;

  /**
   * @param scope Parent construct. The stack's resolved region must be us-east-1.
   * @param id Construct id. Rule names and metric names do not change when this id changes.
   * @param props WebACL metric name, optional built-in rules, and optional logging.
   * @throws Error The stack region is resolved and is not us-east-1.
   * @throws Error `rateLimitPer5Min` is not an integer greater than or equal to 10.
   * @throws Error Built-in rule priorities collide.
   * @throws Error An additional rule omits `priority` or repeats a priority already in use.
   * @throws Error `logGroupName` does not start with `aws-waf-logs-`.
   */
  public constructor(scope: Construct, id: string, props: CloudFrontWebAclComposerProps) {
    super(scope, id);

    ensureCloudFrontRegion(Stack.of(this).region);
    ensureRateLimit(props.rateLimitPer5Min);

    const webAcl = new CfnWebACL(this, 'Resource', {
      scope: WEB_ACL_SCOPE,
      defaultAction: { allow: {} },
      description: props.description,
      visibilityConfig: visibilityConfig(props.metricName),
      rules: buildRules(props),
    });

    this.webAclArn = webAcl.attrArn;
    this.webAclId = webAcl.attrId;

    if (props.logging === undefined) {
      return;
    }
    this.logGroup = addLogging(this, this.webAclArn, props.logging);
  }
}
