import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { type CfnWebACL } from 'aws-cdk-lib/aws-wafv2';
import { CloudFrontWebAclComposer, type CloudFrontWebAclComposerProps } from '../src';

const stackIn = (region: string): Stack => {
  const app = new App();
  return new Stack(app, 'Test', {
    env: {
      account: '123456789012',
      region,
    },
  });
};

const compose = (stack: Stack, props: CloudFrontWebAclComposerProps): void => {
  new CloudFrontWebAclComposer(stack, 'WebAcl', props);
};

describe('stack region', () => {
  test('rejects a resolved region other than us-east-1', () => {
    const stack = stackIn('ap-northeast-1');

    expect(() => compose(stack, { metricName: 'Site' })).toThrow(
      'CloudFront WebACL must be created in a stack whose resolved region is us-east-1',
    );
  });

  test('allows an unresolved region', () => {
    const app = new App();
    const stack = new Stack(app, 'Test');

    expect(() => compose(stack, { metricName: 'Site' })).not.toThrow();
    Template.fromStack(stack).resourceCountIs('AWS::WAFv2::WebACL', 1);
  });
});

describe('rate limit', () => {
  test.each([9, 1.5])('rejects %s', (rateLimitPer5Min) => {
    const stack = stackIn('us-east-1');

    expect(() => compose(stack, { metricName: 'Site', rateLimitPer5Min })).toThrow(
      'rateLimitPer5Min must be an integer greater than or equal to 10',
    );
  });
});

describe('rule priority', () => {
  test('rejects built-in rules that share a priority', () => {
    const stack = stackIn('us-east-1');

    expect(() => compose(stack, {
      metricName: 'Site',
      allowedCountryCodes: ['JP'],
      rateLimitPer5Min: 100,
      builtinRulePriority: { rateLimit: 5 },
    })).toThrow('builtinRulePriority assigns the same priority to more than one built-in rule');
  });

  test('rejects an additional rule that shares a priority', () => {
    const stack = stackIn('us-east-1');

    expect(() => compose(stack, {
      metricName: 'Site',
      allowedCountryCodes: ['JP'],
      additionalRules: [
        {
          name: 'Extra',
          priority: 5,
          action: { block: {} },
          statement: { geoMatchStatement: { countryCodes: ['US'] } },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'Extra',
            sampledRequestsEnabled: true,
          },
        },
      ],
    })).toThrow('additionalRules priority duplicates another rule');
  });

  test('rejects additional rules that share a priority with each other', () => {
    const stack = stackIn('us-east-1');
    const rule = {
      name: 'Extra',
      priority: 30,
      action: { block: {} },
      statement: { geoMatchStatement: { countryCodes: ['US'] } },
      visibilityConfig: {
        cloudWatchMetricsEnabled: true,
        metricName: 'Extra',
        sampledRequestsEnabled: true,
      },
    };

    expect(() => compose(stack, {
      metricName: 'Site',
      additionalRules: [rule, { ...rule, name: 'ExtraAgain' }],
    })).toThrow('additionalRules priority duplicates another rule');
  });

  test('rejects an additional rule without a priority', () => {
    const stack = stackIn('us-east-1');
    // RuleProperty requires priority. Omit it to lock the runtime check for callers that bypass the type.
    const rule = {
      name: 'Extra',
      statement: { geoMatchStatement: { countryCodes: ['US'] } },
      visibilityConfig: {
        cloudWatchMetricsEnabled: true,
        metricName: 'Extra',
        sampledRequestsEnabled: true,
      },
    } as CfnWebACL.RuleProperty;

    expect(() => compose(stack, {
      metricName: 'Site',
      additionalRules: [rule],
    })).toThrow('additionalRules priority is required');
  });
});
