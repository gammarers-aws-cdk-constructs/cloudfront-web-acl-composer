import { ProjenCdkConstructLibrary } from '@gammarers/projen-projects';
const project = new ProjenCdkConstructLibrary({
  cdkVersion: '2.272.0',
  name: 'cloudfront-web-acl-composer',
  repositoryUrl: 'https://github.com/gammarers-aws-cdk-constructs/cloudfront-web-acl-composer.git',
  devDeps: [
    // my-projen-projects
    '@gammarers/projen-projects@^0.8.0',
  ],
});
project.synth();