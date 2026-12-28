import { App, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { RetentionDays } from 'aws-cdk-lib/aws-logs';
import { CloudFrontWebAclComposer, type CloudFrontWebAclComposerProps } from '../src';

const ACCOUNT = '123456789012';

const synthesize = (props: CloudFrontWebAclComposerProps): { readonly template: Template; readonly composer: CloudFrontWebAclComposer } => {
  const app = new App();
  const stack = new Stack(app, 'Test', {
    env: {
      account: ACCOUNT,
      region: 'us-east-1',
    },
  });
  const composer = new CloudFrontWebAclComposer(stack, 'WebAcl', props);
  return { template: Template.fromStack(stack), composer };
};

const resourcePolicyDocument = (template: Template) => {
  const policies = template.findResources('AWS::Logs::ResourcePolicy');
  return Object.values(policies)[0].Properties.PolicyDocument;
};

describe('log delivery', () => {
  test('writes redacted logs to a retained log group', () => {
    const { template, composer } = synthesize({
      metricName: 'Site',
      logging: {
        logGroupName: 'aws-waf-logs-site',
      },
    });

    expect(composer.logGroup).toBeDefined();
    template.resourceCountIs('AWS::Logs::LogGroup', 1);
    template.resourceCountIs('AWS::Logs::ResourcePolicy', 1);
    template.resourceCountIs('AWS::WAFv2::LoggingConfiguration', 1);
    template.hasResource('AWS::Logs::LogGroup', {
      DeletionPolicy: 'RetainExceptOnCreate',
      UpdateReplacePolicy: 'Retain',
      Properties: Match.objectLike({
        LogGroupName: 'aws-waf-logs-site',
      }),
    });

    expect(resourcePolicyDocument(template)).toEqual({
      'Fn::Join': [
        '',
        [
          '{"Statement":[{"Action":["logs:CreateLogStream","logs:PutLogEvents"],'
          + `"Condition":{"StringEquals":{"aws:SourceAccount":"${ACCOUNT}"},`
          + '"ArnLike":{"aws:SourceArn":"arn:',
          { Ref: 'AWS::Partition' },
          `:logs:us-east-1:${ACCOUNT}:*"}},"Effect":"Allow",`
          + '"Principal":{"Service":"delivery.logs.amazonaws.com"},"Resource":"',
          { 'Fn::GetAtt': [template.getResourceId('AWS::Logs::LogGroup'), 'Arn'] },
          '"}],"Version":"2012-10-17"}',
        ],
      ],
    });

    const logging = Object.values(template.findResources('AWS::WAFv2::LoggingConfiguration'))[0];
    expect(logging.DependsOn).toContain(template.getResourceId('AWS::Logs::ResourcePolicy'));
    expect(logging.Properties.RedactedFields).toEqual([
      { QueryString: {} },
      { SingleHeader: { Name: 'authorization' } },
      { SingleHeader: { Name: 'x-id-token' } },
      { SingleHeader: { Name: 'x-api-key' } },
      { SingleHeader: { Name: 'x-amz-security-token' } },
    ]);
    expect(logging.Properties.LogDestinationConfigs).toEqual([
      { 'Fn::GetAtt': [template.getResourceId('AWS::Logs::LogGroup'), 'Arn'] },
    ]);
    expect(logging.Properties.ResourceArn).toEqual({
      'Fn::GetAtt': [template.getResourceId('AWS::WAFv2::WebACL'), 'Arn'],
    });
  });

  test('uses caller log settings', () => {
    const { template } = synthesize({
      metricName: 'Site',
      logging: {
        retention: RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
        redactQueryString: false,
        redactedHeaders: ['x-custom'],
      },
    });

    template.hasResource('AWS::Logs::LogGroup', {
      DeletionPolicy: 'Delete',
      UpdateReplacePolicy: 'Delete',
      Properties: Match.objectLike({
        LogGroupName: Match.stringLikeRegexp('^aws-waf-logs-'),
        RetentionInDays: 30,
      }),
    });

    const logging = Object.values(template.findResources('AWS::WAFv2::LoggingConfiguration'))[0];
    expect(logging.Properties.RedactedFields).toEqual([
      { SingleHeader: { Name: 'x-custom' } },
    ]);
  });

  test('skips logging when logging is omitted', () => {
    const { template, composer } = synthesize({ metricName: 'Site' });

    expect(composer.logGroup).toBeUndefined();
    template.resourceCountIs('AWS::Logs::LogGroup', 0);
    template.resourceCountIs('AWS::Logs::ResourcePolicy', 0);
    template.resourceCountIs('AWS::WAFv2::LoggingConfiguration', 0);
  });
});

describe('log group name', () => {
  test('generates a name that starts with aws-waf-logs- when logGroupName is omitted', () => {
    const { template } = synthesize({
      metricName: 'Site',
      logging: {},
    });

    const logGroup = Object.values(template.findResources('AWS::Logs::LogGroup'))[0];
    expect(logGroup.Properties.LogGroupName).toMatch(/^aws-waf-logs-/);
  });

  test('rejects a name that does not start with aws-waf-logs-', () => {
    const app = new App();
    const stack = new Stack(app, 'Test', {
      env: {
        account: ACCOUNT,
        region: 'us-east-1',
      },
    });

    expect(() => new CloudFrontWebAclComposer(stack, 'WebAcl', {
      metricName: 'Site',
      logging: { logGroupName: 'site-logs' },
    })).toThrow('logGroupName must start with aws-waf-logs-');
  });
});

describe('representative templates', () => {
  test.each<{ readonly label: string; readonly props: CloudFrontWebAclComposerProps }>([
    {
      label: 'logging',
      props: {
        metricName: 'Site',
        logging: {
          logGroupName: 'aws-waf-logs-site',
        },
      },
    },
  ])('$label', ({ props }) => {
    expect(synthesize(props).template.toJSON()).toMatchSnapshot();
  });
});
