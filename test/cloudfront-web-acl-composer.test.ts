import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { CloudFrontWebAclComposer, type CloudFrontWebAclComposerProps } from '../src';

const fileTransferProps = (): CloudFrontWebAclComposerProps => {
  return {
    description: 'File transfer',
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
  };
};

const synthesize = (props: CloudFrontWebAclComposerProps): Template => {
  const app = new App();
  const stack = new Stack(app, 'Test', {
    env: {
      account: '123456789012',
      region: 'us-east-1',
    },
  });
  new CloudFrontWebAclComposer(stack, 'WebAcl', props);
  const template = Template.fromStack(stack);
  template.resourceCountIs('AWS::WAFv2::WebACL', 1);
  return template;
};

interface WebAclRule {
  readonly Name: string;
  readonly Priority: number;
  readonly Statement: {
    readonly ManagedRuleGroupStatement?: {
      readonly VendorName?: string;
      readonly ScopeDownStatement?: unknown;
      readonly RuleActionOverrides?: unknown;
    };
    readonly RateBasedStatement?: {
      readonly Limit: number;
      readonly AggregateKeyType: string;
    };
  };
}

const rulesOf = (template: Template): WebAclRule[] => {
  const resources = template.findResources('AWS::WAFv2::WebACL');
  const resource = Object.values(resources)[0];
  return resource.Properties.Rules;
};

const uriPrefixByteMatch = (prefix: string) => {
  return {
    FieldToMatch: { UriPath: {} },
    PositionalConstraint: 'STARTS_WITH',
    SearchString: prefix,
    TextTransformations: [
      { Priority: 0, Type: 'LOWERCASE' },
    ],
  };
};

describe('built-in rules', () => {
  test('reproduces file-transfer priorities', () => {
    const app = new App();
    const stack = new Stack(app, 'Test', {
      env: {
        account: '123456789012',
        region: 'us-east-1',
      },
    });
    const composer = new CloudFrontWebAclComposer(stack, 'WebAcl', fileTransferProps());
    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::WAFv2::WebACL', 1);
    const webAclId = template.getResourceId('AWS::WAFv2::WebACL');

    expect(stack.resolve(composer.webAclArn)).toEqual({
      'Fn::GetAtt': [webAclId, 'Arn'],
    });
    expect(stack.resolve(composer.webAclId)).toEqual({
      'Fn::GetAtt': [webAclId, 'Id'],
    });

    template.hasResourceProperties('AWS::WAFv2::WebACL', {
      Name: Match.absent(),
      Scope: 'CLOUDFRONT',
      Description: 'File transfer',
      DefaultAction: { Allow: {} },
      VisibilityConfig: {
        CloudWatchMetricsEnabled: true,
        MetricName: 'FileTransfer',
        SampledRequestsEnabled: true,
      },
      Rules: [
        Match.objectLike({
          Name: 'BlockOutsideAllowedCountries',
          Priority: 5,
          Action: { Block: {} },
          Statement: {
            NotStatement: {
              Statement: {
                GeoMatchStatement: { CountryCodes: ['JP'] },
              },
            },
          },
          VisibilityConfig: {
            CloudWatchMetricsEnabled: true,
            MetricName: 'BlockOutsideAllowedCountries',
            SampledRequestsEnabled: true,
          },
        }),
        Match.objectLike({
          Name: 'AWSManagedRulesCommonRuleSet',
          Priority: 10,
          OverrideAction: { None: {} },
          Statement: {
            ManagedRuleGroupStatement: {
              Name: 'AWSManagedRulesCommonRuleSet',
              VendorName: 'AWS',
              ScopeDownStatement: {
                NotStatement: {
                  Statement: {
                    ByteMatchStatement: uriPrefixByteMatch('/upload/'),
                  },
                },
              },
            },
          },
        }),
        Match.objectLike({
          Name: 'AWSManagedRulesKnownBadInputsRuleSet',
          Priority: 20,
          OverrideAction: { None: {} },
        }),
        Match.objectLike({
          Name: 'RateLimit',
          Priority: 40,
          Action: { Block: {} },
          Statement: {
            RateBasedStatement: {
              Limit: 1000,
              AggregateKeyType: 'IP',
            },
          },
          VisibilityConfig: {
            CloudWatchMetricsEnabled: true,
            MetricName: 'RateLimit',
            SampledRequestsEnabled: true,
          },
        }),
      ],
    });

    const rules = rulesOf(template);
    const priorities = rules.map((rule) => rule.Priority);
    expect(priorities).toEqual([5, 10, 20, 40]);
    expect(new Set(priorities).size).toBe(priorities.length);
    expect(rules[1].Statement.ManagedRuleGroupStatement).toEqual({
      Name: 'AWSManagedRulesCommonRuleSet',
      VendorName: 'AWS',
      ScopeDownStatement: {
        NotStatement: {
          Statement: {
            ByteMatchStatement: uriPrefixByteMatch('/upload/'),
          },
        },
      },
    });
    expect(rules[2].Statement.ManagedRuleGroupStatement).toEqual({
      Name: 'AWSManagedRulesKnownBadInputsRuleSet',
      VendorName: 'AWS',
    });
  });

  test('skips the country rule when the allow list is empty', () => {
    const template = synthesize({
      metricName: 'Site',
      allowedCountryCodes: [],
      rateLimitPer5Min: 10,
    });

    const rules = rulesOf(template);
    expect(rules.map((rule) => rule.Name)).toEqual(['RateLimit']);
    expect(rules[0].Statement.RateBasedStatement).toEqual({
      Limit: 10,
      AggregateKeyType: 'IP',
    });
  });

  test('excludes several uri prefixes with or', () => {
    const template = synthesize({
      metricName: 'Site',
      managedRuleGroups: [
        {
          name: 'AWSManagedRulesCommonRuleSet',
          excludedUriPrefixes: ['/upload/', '/internal/'],
        },
      ],
    });

    expect(rulesOf(template)[0].Statement.ManagedRuleGroupStatement!.ScopeDownStatement).toEqual({
      NotStatement: {
        Statement: {
          OrStatement: {
            Statements: [
              { ByteMatchStatement: uriPrefixByteMatch('/upload/') },
              { ByteMatchStatement: uriPrefixByteMatch('/internal/') },
            ],
          },
        },
      },
    });
  });

  test('omits scope-down when excluded prefixes are empty', () => {
    const template = synthesize({
      metricName: 'Site',
      managedRuleGroups: [
        {
          name: 'AWSManagedRulesCommonRuleSet',
          excludedUriPrefixes: [],
        },
      ],
    });

    expect(rulesOf(template)[0].Statement.ManagedRuleGroupStatement).toEqual({
      Name: 'AWSManagedRulesCommonRuleSet',
      VendorName: 'AWS',
    });
  });

  test('uses caller priorities', () => {
    const template = synthesize({
      metricName: 'Site',
      allowedCountryCodes: ['JP'],
      managedRuleGroups: [
        { name: 'AWSManagedRulesCommonRuleSet' },
        { name: 'AWSManagedRulesKnownBadInputsRuleSet' },
      ],
      rateLimitPer5Min: 10,
      builtinRulePriority: {
        country: 1,
        managedStart: 2,
        managedInterval: 3,
        rateLimit: 100,
      },
    });

    expect(rulesOf(template).map((rule) => rule.Priority)).toEqual([1, 2, 5, 100]);
  });

  test('passes rule action overrides and the vendor name', () => {
    const template = synthesize({
      metricName: 'Site',
      managedRuleGroups: [
        {
          name: 'AWSManagedRulesCommonRuleSet',
          vendorName: 'ExampleVendor',
          ruleActionOverrides: [
            {
              name: 'SizeRestrictions_BODY',
              actionToUse: { count: {} },
            },
          ],
        },
      ],
    });

    const statement = rulesOf(template)[0].Statement.ManagedRuleGroupStatement;
    expect(statement!.VendorName).toBe('ExampleVendor');
    expect(statement!.RuleActionOverrides).toEqual([
      {
        Name: 'SizeRestrictions_BODY',
        ActionToUse: { Count: {} },
      },
    ]);
  });

  test('appends additional rules at the caller priority', () => {
    const template = synthesize({
      metricName: 'Site',
      allowedCountryCodes: ['JP'],
      additionalRules: [
        {
          name: 'AllowHealth',
          priority: 30,
          action: { allow: {} },
          statement: { geoMatchStatement: { countryCodes: ['US'] } },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'AllowHealth',
            sampledRequestsEnabled: true,
          },
        },
      ],
    });

    expect(rulesOf(template).map((rule) => ({ name: rule.Name, priority: rule.Priority }))).toEqual([
      { name: 'BlockOutsideAllowedCountries', priority: 5 },
      { name: 'AllowHealth', priority: 30 },
    ]);
  });

  test('places the default rate limit after four managed rule groups', () => {
    const template = synthesize({
      metricName: 'Site',
      managedRuleGroups: [
        { name: 'AWSManagedRulesCommonRuleSet' },
        { name: 'AWSManagedRulesKnownBadInputsRuleSet' },
        { name: 'AWSManagedRulesAmazonIpReputationList' },
        { name: 'AWSManagedRulesAnonymousIpList' },
      ],
      rateLimitPer5Min: 10,
    });

    expect(rulesOf(template).map((rule) => ({ name: rule.Name, priority: rule.Priority }))).toEqual([
      { name: 'AWSManagedRulesCommonRuleSet', priority: 10 },
      { name: 'AWSManagedRulesKnownBadInputsRuleSet', priority: 20 },
      { name: 'AWSManagedRulesAmazonIpReputationList', priority: 30 },
      { name: 'AWSManagedRulesAnonymousIpList', priority: 40 },
      { name: 'RateLimit', priority: 50 },
    ]);
  });

  test('places the default rate limit after three managed rule groups that occupy 40', () => {
    const template = synthesize({
      metricName: 'Site',
      managedRuleGroups: [
        { name: 'AWSManagedRulesCommonRuleSet' },
        { name: 'AWSManagedRulesKnownBadInputsRuleSet' },
        { name: 'AWSManagedRulesAmazonIpReputationList' },
      ],
      rateLimitPer5Min: 10,
      builtinRulePriority: {
        managedStart: 20,
      },
    });

    expect(rulesOf(template).map((rule) => rule.Priority)).toEqual([20, 30, 40, 50]);
  });

  test('keeps the default rate limit at 40 when three managed rule groups leave it free', () => {
    const template = synthesize({
      metricName: 'Site',
      managedRuleGroups: [
        { name: 'AWSManagedRulesCommonRuleSet' },
        { name: 'AWSManagedRulesKnownBadInputsRuleSet' },
        { name: 'AWSManagedRulesAmazonIpReputationList' },
      ],
      rateLimitPer5Min: 10,
    });

    expect(rulesOf(template).map((rule) => rule.Priority)).toEqual([10, 20, 30, 40]);
  });

  test('places the default rate limit after a country rule that occupies 40', () => {
    const template = synthesize({
      metricName: 'Site',
      allowedCountryCodes: ['JP'],
      rateLimitPer5Min: 10,
      builtinRulePriority: {
        country: 40,
      },
    });

    expect(rulesOf(template).map((rule) => ({ name: rule.Name, priority: rule.Priority }))).toEqual([
      { name: 'BlockOutsideAllowedCountries', priority: 40 },
      { name: 'RateLimit', priority: 50 },
    ]);
  });

  test('creates a web acl with no built-in rules', () => {
    const template = synthesize({ metricName: 'Site' });

    template.hasResourceProperties('AWS::WAFv2::WebACL', {
      Name: Match.absent(),
      Description: Match.absent(),
      Scope: 'CLOUDFRONT',
      DefaultAction: { Allow: {} },
      VisibilityConfig: {
        CloudWatchMetricsEnabled: true,
        MetricName: 'Site',
        SampledRequestsEnabled: true,
      },
      Rules: [],
    });
  });
});

describe('representative templates', () => {
  test.each<{ readonly label: string; readonly props: CloudFrontWebAclComposerProps }>([
    { label: 'file transfer', props: fileTransferProps() },
    { label: 'metric name only', props: { metricName: 'Site' } },
  ])('$label', ({ props }) => {
    expect(synthesize(props).toJSON()).toMatchSnapshot();
  });
});
