import { Stack, Token } from 'aws-cdk-lib';
import { CfnWebACL } from 'aws-cdk-lib/aws-wafv2';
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

/** Stable rule names. They do not follow the construct logical id. */
const RULE_NAME = Object.freeze({
  BLOCK_OUTSIDE_ALLOWED_COUNTRIES: 'BlockOutsideAllowedCountries',
  RATE_LIMIT: 'RateLimit',
} as const);

/**
 * Default priorities for the file-transfer layout: country 5, managed groups 10 and 20, rate limit 40.
 */
const DEFAULT_RULE_PRIORITY = Object.freeze({
  COUNTRY: 5,
  MANAGED_START: 10,
  MANAGED_INTERVAL: 10,
  RATE_LIMIT: 40,
} as const);

/** Byte match applied to the URI path before comparing an excluded prefix. */
const URI_PREFIX_MATCH = Object.freeze({
  POSITIONAL_CONSTRAINT: 'STARTS_WITH',
  TEXT_TRANSFORMATION: 'LOWERCASE',
} as const);

const BUILTIN_PRIORITY_ERROR = 'builtinRulePriority assigns the same priority to more than one built-in rule';
const ADDITIONAL_PRIORITY_REQUIRED_ERROR = 'additionalRules priority is required';
const ADDITIONAL_PRIORITY_DUPLICATE_ERROR = 'additionalRules priority duplicates another rule';
const RATE_LIMIT_ERROR = 'rateLimitPer5Min must be an integer greater than or equal to 10';
const REGION_ERROR = 'CloudFront WebACL must be created in a stack whose resolved region is us-east-1';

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
   * @default 40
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
}

interface ResolvedRulePriority {
  readonly country: number;
  readonly managedStart: number;
  readonly managedInterval: number;
  readonly rateLimit: number;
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

const rulePriority = (option: BuiltinRulePriorityOption | undefined): ResolvedRulePriority => {
  return {
    country: option?.country ?? DEFAULT_RULE_PRIORITY.COUNTRY,
    managedStart: option?.managedStart ?? DEFAULT_RULE_PRIORITY.MANAGED_START,
    managedInterval: option?.managedInterval ?? DEFAULT_RULE_PRIORITY.MANAGED_INTERVAL,
    rateLimit: option?.rateLimit ?? DEFAULT_RULE_PRIORITY.RATE_LIMIT,
  };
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
    name: RULE_NAME.BLOCK_OUTSIDE_ALLOWED_COUNTRIES,
    priority,
    action: { block: {} },
    statement: countryBlockStatement(countryCodes),
    visibilityConfig: visibilityConfig(RULE_NAME.BLOCK_OUTSIDE_ALLOWED_COUNTRIES),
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
      positionalConstraint: URI_PREFIX_MATCH.POSITIONAL_CONSTRAINT,
      textTransformations: [
        {
          priority: 0,
          type: URI_PREFIX_MATCH.TEXT_TRANSFORMATION,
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

const rateLimitRule = (limit: number, priority: number): CfnWebACL.RuleProperty => {
  return {
    name: RULE_NAME.RATE_LIMIT,
    priority,
    action: { block: {} },
    statement: {
      rateBasedStatement: {
        limit,
        aggregateKeyType: RATE_AGGREGATE_KEY_TYPE,
      },
    },
    visibilityConfig: visibilityConfig(RULE_NAME.RATE_LIMIT),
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

  const countryRule = countryBlockRule(props.allowedCountryCodes, priority.country);
  if (countryRule !== undefined) {
    takePriority(used, countryRule.priority);
    rules.push(countryRule);
  }

  for (const [index, option] of (props.managedRuleGroups ?? []).entries()) {
    const managedPriority = priority.managedStart + (index * priority.managedInterval);
    takePriority(used, managedPriority);
    rules.push(managedRuleGroup(option, managedPriority));
  }

  if (props.rateLimitPer5Min !== undefined) {
    takePriority(used, priority.rateLimit);
    rules.push(rateLimitRule(props.rateLimitPer5Min, priority.rateLimit));
  }

  for (const rule of props.additionalRules ?? []) {
    takeAdditionalPriority(used, rule);
    rules.push(rule);
  }

  return rules;
};

/**
 * CloudFront WebACL (scope `CLOUDFRONT`) with country, managed-rule, and rate-limit rules.
 *
 * Create it in a stack in us-east-1. The default action is allow.
 * Each built-in rule and the WebACL publish CloudWatch metrics and sampled requests.
 */
export class CloudFrontWebAclComposer extends Construct {
  /** ARN of the WebACL. Set this on a distribution as `webAclId`. */
  public readonly webAclArn: string;

  /** ID of the WebACL. */
  public readonly webAclId: string;

  /**
   * @param scope Parent construct. The stack's resolved region must be us-east-1.
   * @param id Construct id. Rule names and metric names do not change when this id changes.
   * @param props WebACL metric name and optional built-in rules.
   * @throws Error The stack region is resolved and is not us-east-1.
   * @throws Error `rateLimitPer5Min` is not an integer greater than or equal to 10.
   * @throws Error Built-in rule priorities collide.
   * @throws Error An additional rule omits `priority` or repeats a priority already in use.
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
  }
}
