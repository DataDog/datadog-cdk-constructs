import { App, Fn, Stack, Token } from "aws-cdk-lib";
import { Annotations, Match, Template } from "aws-cdk-lib/assertions";
import { Key } from "aws-cdk-lib/aws-kms";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";
import {
  addCdkConstructVersionTag,
  checkForMultipleApiKeys,
  DatadogAppSecMode,
  DatadogLambda,
  DD_HANDLER_ENV_VAR,
  DD_TAGS,
} from "../src/index";
const { ISecret } = require("aws-cdk-lib/aws-secretsmanager");
const versionJson = require("../version.json");
const EXTENSION_LAYER_VERSION = 5;
const CUSTOM_EXTENSION_LAYER_ARN = "arn:aws:lambda:us-east-1:123456789:layer:Datadog-Extension-custom:1";
const NODE_LAYER_VERSION = 91;

describe("validateProps", () => {
  it("throws an error when the site is set to an invalid site URL", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    let threwError = false;
    let thrownError: Error | undefined;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerVersion: EXTENSION_LAYER_VERSION,
        apiKey: "1234",
        enableDatadogTracing: false,
        flushMetricsToLogs: false,
        site: "dataDOGEhq.com",
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(true);
    expect(thrownError?.message).toEqual(
      "Warning: Invalid site URL. Must be one of: datadoghq.com, datadoghq.eu, us3.datadoghq.com, us5.datadoghq.com, ap1.datadoghq.com, ap2.datadoghq.com, uk1.datadoghq.com, ddog-gov.com, us2.ddog-gov.com.",
    );
  });

  it("throws an error when llmObsEnabled is true without llmObsMlApp", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    let threwError = false;
    let thrownError: Error | undefined;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerVersion: EXTENSION_LAYER_VERSION,
        apiKey: "1234",
        enableDatadogTracing: false,
        flushMetricsToLogs: false,
        llmObsEnabled: true,
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(true);
    expect(thrownError?.message).toEqual("When `llmObsEnabled` is true, `llmObsMlApp` must also be set.");
  });

  it("throws an error when llmObsMlApp is set to an invalid value", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    let threwError = false;
    let thrownError: Error | undefined;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerVersion: EXTENSION_LAYER_VERSION,
        apiKey: "1234",
        enableDatadogTracing: false,
        flushMetricsToLogs: false,
        llmObsEnabled: true,
        llmObsMlApp: "invalid-app-name!",
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(true);
    expect(thrownError?.message).toEqual(
      "`llmObsMlApp` must only contain up to 193 alphanumeric characters, hyphens, underscores, periods, and slashes.",
    );
  });

  it("doesn't throw an error when the site is invalid and DD_CDK_BYPASS_SITE_VALIDATION is true", () => {
    process.env.DD_CDK_BYPASS_SITE_VALIDATION = "true";
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    let threwError = false;
    let thrownError: Error | undefined;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerVersion: EXTENSION_LAYER_VERSION,
        apiKey: "1234",
        enableDatadogTracing: false,
        flushMetricsToLogs: false,
        site: "dataDOGEhq.com",
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(false);
    expect(thrownError?.message).toEqual(undefined);
    process.env.DD_CDK_BYPASS_SITE_VALIDATION = undefined;
  });

  it("doesn't throw an error when the site is set as a cdk token", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    let threwError = false;
    let thrownError: Error | undefined;
    const datadogSite = "${Token[TOKEN.100]}" as Token;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerVersion: EXTENSION_LAYER_VERSION,
        apiKey: "1234",
        enableDatadogTracing: false,
        flushMetricsToLogs: false,
        site: `${datadogSite}`,
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(false);
    expect(thrownError?.message).toEqual(undefined);
  });

  it("doesn't throw an error if an apiKeySecret is set", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });

    const secret: typeof ISecret = {
      secretArn: "dummy-arn",
      grantRead() {
        return;
      },
    };

    let threwError = false;
    let thrownError: Error | undefined;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerVersion: EXTENSION_LAYER_VERSION,
        apiKeySecret: secret,
        enableDatadogTracing: false,
        flushMetricsToLogs: false,
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(false);
    expect(thrownError?.message).toEqual(undefined);
  });

  it("throws error if flushMetricsToLogs is false and both API key and KMS API key are undefined", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "us-west-2",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    expect(() => {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        forwarderArn: "forwarder-arn",
        flushMetricsToLogs: false,
        site: "datadoghq.com",
      });
      datadogLambda.addLambdaFunctions([hello]);
    }).toThrow(
      "When `flushMetricsToLogs` is false, `apiKey`, `apiKeySecretArn`, `apiKeySsmArn`, or `apiKmsKey` must also be set.",
    );
  });

  it("throws an error when the `extensionLayerVersion` is set and neither the `apiKey` nor `apiKmsKey` is set", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    let threwError = false;
    let thrownError: Error | undefined;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerVersion: EXTENSION_LAYER_VERSION,
        addLayers: true,
        enableDatadogTracing: false,
        flushMetricsToLogs: true,
        site: "datadoghq.com",
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(true);
    expect(thrownError?.message).toEqual(
      "When `extensionLayerVersion` or `extensionLayerArn` is set, `apiKey`, `apiKeySecretArn`, `apiKeySsmArn`, or `apiKmsKey` must also be set.",
    );
  });

  it("throws an error when the `extensionLayerArn` is set and neither the `apiKey` nor `apiKmsKey` is set", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    let threwError = false;
    let thrownError: Error | undefined;
    try {
      const datadogLambda = new DatadogLambda(stack, "Datadog", {
        nodeLayerVersion: NODE_LAYER_VERSION,
        extensionLayerArn: CUSTOM_EXTENSION_LAYER_ARN,
        addLayers: true,
        enableDatadogTracing: false,
        flushMetricsToLogs: true,
        site: "datadoghq.com",
      });
      datadogLambda.addLambdaFunctions([hello]);
    } catch (e) {
      threwError = true;
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    expect(threwError).toBe(true);
    expect(thrownError?.message).toEqual(
      "When `extensionLayerVersion` or `extensionLayerArn` is set, `apiKey`, `apiKeySecretArn`, `apiKeySsmArn`, or `apiKmsKey` must also be set.",
    );
  });

  it("throws an error if enableDatadogASM is enabled and enableDatadogTracing is not", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    expect(
      () =>
        new DatadogLambda(stack, "Datadog", {
          enableDatadogTracing: false,
          enableDatadogASM: true,
        }),
    ).toThrow(
      "App and API Protection requires `enableDatadogTracing` and either `extensionLayerVersion` or `extensionLayerArn` when `datadogAppSecMode` or `enableDatadogASM` enable it.",
    );
  });

  it("throws an error if enableDatadogASM is enabled and extensionLayerVersion is not", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    expect(
      () =>
        new DatadogLambda(stack, "Datadog", {
          enableDatadogASM: true,
        }),
    ).toThrow(
      "App and API Protection requires `enableDatadogTracing` and either `extensionLayerVersion` or `extensionLayerArn` when `datadogAppSecMode` or `enableDatadogASM` enable it.",
    );
  });

  it("throws an error if enableDatadogASM and datadogAppSecMode are both set", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    expect(
      () =>
        new DatadogLambda(stack, "Datadog", {
          enableDatadogASM: true,
          datadogAppSecMode: DatadogAppSecMode.ON,
        }),
    ).toThrow("`datadogAppSecMode` and `enableDatadogASM` are mutually exclusive; set only `datadogAppSecMode`.");
  });
});

describe("addCdkConstructVersionTag", () => {
  it("adds the dd_cdk_construct tag to all lambda function", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello1 = new lambda.Function(stack, "HelloHandler1", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const hello2 = new lambda.Function(stack, "HelloHandler2", {
      runtime: lambda.Runtime.PYTHON_3_8,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    addCdkConstructVersionTag(hello1);
    addCdkConstructVersionTag(hello2);
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Runtime: "nodejs18.x",
      Tags: [
        {
          Key: "dd_cdk_construct",
          Value: `v${versionJson.version}`,
        },
      ],
    });
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Runtime: "python3.8",
      Tags: [
        {
          Key: "dd_cdk_construct",
          Value: `v${versionJson.version}`,
        },
      ],
    });
  });
  it("Does not call the addForwarder function when the extension is enabled", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello1 = new lambda.Function(stack, "HelloHandler1", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });

    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      addLayers: true,
      enableDatadogTracing: false,
      flushMetricsToLogs: true,
      site: "datadoghq.com",
      forwarderArn: "forwarder-arn",
      apiKey: "1234",
    });

    datadogLambda.addLambdaFunctions([hello1]);
    Template.fromStack(stack).resourceCountIs("AWS::Logs::SubscriptionFilter", 0);
  });
  it("Does not call the addForwarder function when the custom extension is enabled", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });
    const hello1 = new lambda.Function(stack, "HelloHandler1", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });

    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerArn: CUSTOM_EXTENSION_LAYER_ARN,
      addLayers: true,
      enableDatadogTracing: false,
      flushMetricsToLogs: true,
      site: "datadoghq.com",
      forwarderArn: "forwarder-arn",
      apiKey: "1234",
    });

    datadogLambda.addLambdaFunctions([hello1]);
    Template.fromStack(stack).resourceCountIs("AWS::Logs::SubscriptionFilter", 0);
  });

  it("Does call the addForwarderToNonLambdaLogGroups function when the extension is enabled", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });

    const helloLogGroup = new LogGroup(stack, "helloLogGroup");

    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      addLayers: true,
      enableDatadogTracing: false,
      flushMetricsToLogs: true,
      site: "datadoghq.com",
      forwarderArn: "arn:test:forwarder:sa-east-1:12345678:1",
      apiKey: "1234",
    });

    datadogLambda.addForwarderToNonLambdaLogGroups([helloLogGroup]);

    Template.fromStack(stack).resourceCountIs("AWS::Logs::SubscriptionFilter", 1);
  });

  it("Does call the addForwarderToNonLambdaLogGroups function when the custom extension is enabled", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "sa-east-1",
      },
    });

    const helloLogGroup = new LogGroup(stack, "helloLogGroup");

    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerArn: CUSTOM_EXTENSION_LAYER_ARN,
      addLayers: true,
      enableDatadogTracing: false,
      flushMetricsToLogs: true,
      site: "datadoghq.com",
      forwarderArn: "arn:test:forwarder:sa-east-1:12345678:1",
      apiKey: "1234",
    });

    datadogLambda.addForwarderToNonLambdaLogGroups([helloLogGroup]);

    Template.fromStack(stack).resourceCountIs("AWS::Logs::SubscriptionFilter", 1);
  });
});

describe("checkForMultipleApiKeys", () => {
  it("throws error if both API key and KMS API key are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKey: "1234",
        apiKmsKey: "5678",
      });
    }).toThrow("`apiKey`, `apiKmsKey` should not be set at the same time.");
  });

  it("throws error if both API key and API key secret ARN are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKey: "1234",
        apiKeySecretArn: "some-resource:from:aws:secrets-manager:arn",
      });
    }).toThrow("`apiKey`, `apiKeySecretArn` should not be set at the same time.");
  });

  it("throws error if both API key secret ARN and KMS API key are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKeySecretArn: "some-resource:from:aws:secrets-manager:arn",
        apiKmsKey: "5678",
      });
    }).toThrow("`apiKmsKey`, `apiKeySecretArn` should not be set at the same time.");
  });

  it("throws error if both API key secret ARN and KMS API key are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKey: "1234",
        apiKeySecretArn: "some-resource:from:aws:secrets-manager:arn",
        apiKmsKey: "5678",
      });
    }).toThrow("`apiKey`, `apiKmsKey`, `apiKeySecretArn` should not be set at the same time.");
  });

  it("throws error if both API key and SSM parameter ARN are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKey: "1234",
        apiKeySsmArn: "/datadog/api_key",
      });
    }).toThrow("`apiKey`, `apiKeySsmArn` should not be set at the same time.");
  });

  it("throws error if both API key secret ARN and SSM parameter ARN are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKeySecretArn: "some-resource:from:aws:secrets-manager:arn",
        apiKeySsmArn: "/datadog/api_key",
      });
    }).toThrow("`apiKeySecretArn`, `apiKeySsmArn` should not be set at the same time.");
  });

  it("throws error if both KMS API key and SSM parameter ARN are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKmsKey: "5678",
        apiKeySsmArn: "/datadog/api_key",
      });
    }).toThrow("`apiKmsKey`, `apiKeySsmArn` should not be set at the same time.");
  });

  it("throws error if all API key sources are defined", () => {
    expect(() => {
      checkForMultipleApiKeys({
        apiKey: "1234",
        apiKeySecretArn: "some-resource:from:aws:secrets-manager:arn",
        apiKeySsmArn: "/datadog/api_key",
        apiKmsKey: "5678",
      });
    }).toThrow("`apiKey`, `apiKmsKey`, `apiKeySecretArn`, `apiKeySsmArn` should not be set at the same time.");
  });
});

describe("apiKeySecret", () => {
  it("sets apiKeySecretArn", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const secret: typeof ISecret = {
      secretArn: "dummy-arn",
      grantRead() {
        return;
      },
    };
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKeySecret: secret,
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
    });
    datadogLambda.addLambdaFunctions([hello]);
    expect(datadogLambda.transport.apiKeySecretArn).toEqual("dummy-arn");
  });
  it("overrides apiKeySecretArn", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const secret: typeof ISecret = {
      secretArn: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key-from-isecret",
      grantRead() {
        return;
      },
    };
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKeySecret: secret,
      apiKeySecretArn: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
    });
    datadogLambda.addLambdaFunctions([hello]);
    expect(datadogLambda.transport.apiKeySecretArn).toEqual(
      "arn:aws:secretsmanager:sa-east-1:123:secret:test-key-from-isecret",
    );
  });

  it("grants decrypt access to the encryption key when apiKeySecret has an encryption key", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });

    const secret = new Secret(stack, "DatadogApiKeySecret", {
      encryptionKey: new Key(stack, "DatadogApiKeySecretKey"),
    });

    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKeySecret: secret,
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
    });
    datadogLambda.addLambdaFunctions([hello]);

    Template.fromStack(stack).hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: [
          {
            Action: ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"],
            Effect: "Allow",
            Resource: {
              Ref: "DatadogApiKeySecret1B324DAE",
            },
          },
          {
            Action: "kms:Decrypt",
            Effect: "Allow",
            Resource: {
              "Fn::GetAtt": ["DatadogApiKeySecretKey14C5CA29", "Arn"],
            },
          },
        ],
      },
    });
  });
});

describe("addLambdaFunctions", () => {
  it("automatically gives lambdas secret read access to the given apiKeySecretArn by default", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKeySecretArn: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
    });
    datadogLambda.addLambdaFunctions([hello], stack);
    Template.fromStack(stack).hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: [
          {
            Action: ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"],
            Resource: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key-??????",
          },
        ],
      },
    });
  });

  it("gives every lambda secret read access to the given apiKeySecretArn", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const functions = ["HelloHandler", "WorldHandler", "LaterHandler"].map(
      (id) =>
        new lambda.Function(stack, id, {
          runtime: lambda.Runtime.NODEJS_18_X,
          code: lambda.Code.fromInline("test"),
          handler: "hello.handler",
        }),
    );
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKeySecretArn: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key",
    });
    datadogLambda.addLambdaFunctions(functions.slice(0, 2), stack);
    datadogLambda.addLambdaFunctions(functions.slice(2), stack);
    Template.fromStack(stack).resourcePropertiesCountIs(
      "AWS::IAM::Policy",
      {
        PolicyDocument: {
          Statement: [
            {
              Action: ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"],
              Resource: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key-??????",
            },
          ],
        },
      },
      3,
    );
  });

  it("gives a lambda secret read access when it is added again with other constructs and secrets", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const secretArns = ["key-1", "key-2"].map((name) => `arn:aws:secretsmanager:sa-east-1:123:secret:${name}`);
    secretArns.forEach((apiKeySecretArn, i) => {
      const datadogLambda = new DatadogLambda(stack, `Datadog${i}`, { addLayers: false, apiKeySecretArn });
      datadogLambda.addLambdaFunctions([hello], stack);
      datadogLambda.addLambdaFunctions([hello], new Construct(stack, `Other${i}`));
    });
    Template.fromStack(stack).hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: secretArns.map((arn) => ({
          Action: ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"],
          Resource: `${arn}-??????`,
        })),
      },
    });
  });

  it("doesn't give lambdas secret read access to the given apiKeySecretArn if grantSecretReadAccess is false", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKeySecretArn: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
      grantSecretReadAccess: false,
    });
    datadogLambda.addLambdaFunctions([hello], stack);
    Template.fromStack(stack).resourceCountIs("AWS::IAM::Policy", 0);
  });

  it("doesn't instrument the lambda function if Node version is unsupported", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      // unresolved Node runtime. Its name is like '${Token[TOKEN.330]}'.
      runtime: new lambda.Runtime(Fn.importValue(lambda.Runtime.NODEJS_LATEST.name), lambda.RuntimeFamily.NODEJS, {
        supportsInlineCode: true,
        isVariable: true,
      }),
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      addLayers: true,
      apiKeySecretArn: "arn:aws:secretsmanager:sa-east-1:123:secret:test-key",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
      grantSecretReadAccess: false,
      forwarderArn: "forwarder-arn",
    });
    datadogLambda.addLambdaFunctions([hello], stack);
    Template.fromStack(stack).resourceCountIs("AWS::Logs::SubscriptionFilter", 0);
    const lambdaFunction = Object.values(Template.fromStack(stack).findResources("AWS::Lambda::Function"))[0];
    expect(lambdaFunction.Properties.hasOwnProperty("Tags")).toBe(false);
  });
});

describe("redirectHandler", () => {
  it("doesn't redirect handler when explicitly set to `false`", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "us-west-2",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      redirectHandler: false,
      nodeLayerVersion: NODE_LAYER_VERSION,
    });
    datadogLambda.addLambdaFunctions([hello]);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Handler: "hello.handler",
    });
  });

  it("redirects handler by default", () => {
    const app = new App();
    const stack = new Stack(app, "stack", {
      env: {
        region: "us-west-2",
      },
    });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", { nodeLayerVersion: NODE_LAYER_VERSION });
    datadogLambda.addLambdaFunctions([hello]);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_HANDLER_ENV_VAR]: "hello.handler",
        },
      },
    });
  });
});

describe("overrideGitMetadata", () => {
  it("overrides new lambda functions", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
    });
    datadogLambda.overrideGitMetadata("fake-sha", "fake-url");
    datadogLambda.addLambdaFunctions([hello], stack);
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.commit\\.sha:fake-sha"),
        },
      },
    });
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.repository_url:fake-url"),
        },
      },
    });
  });

  it("overrides existing lambda functions", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
    });
    datadogLambda.addLambdaFunctions([hello], stack);
    datadogLambda.overrideGitMetadata("fake-sha", "fake-url");
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.commit\\.sha:fake-sha"),
        },
      },
    });
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.repository_url:fake-url"),
        },
      },
    });
  });

  it("overrides both existing and new lambda functions", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const goodbye = new lambda.Function(stack, "GoodbyeHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
    });
    datadogLambda.addLambdaFunctions([hello], stack);
    datadogLambda.overrideGitMetadata("fake-sha", "fake-url");
    datadogLambda.addLambdaFunctions([goodbye], stack);

    // Both functions should have the overridden values
    Template.fromStack(stack).resourceCountIs("AWS::Lambda::Function", 2);
    Template.fromStack(stack).allResourcesProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.commit\\.sha:fake-sha"),
        },
      },
    });
    Template.fromStack(stack).allResourcesProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.repository_url:fake-url"),
        },
      },
    });
  });

  it("overrides only the sha for both existing and new lambda functions while preserving existing tags", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const goodbye = new lambda.Function(stack, "GoodbyeHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
      tags: "testVar:xyz",
    });
    datadogLambda.addLambdaFunctions([hello], stack);
    datadogLambda.overrideGitMetadata("fake-sha");
    datadogLambda.addLambdaFunctions([goodbye], stack);

    Template.fromStack(stack).resourceCountIs("AWS::Lambda::Function", 2);
    Template.fromStack(stack).allResourcesProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.commit\\.sha:fake-sha"),
        },
      },
    });
    Template.fromStack(stack).allResourcesProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("testVar:xyz"),
        },
      },
    });
  });

  it("overrides only the sha for both existing and new lambda functions", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const goodbye = new lambda.Function(stack, "GoodbyeHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
    });
    datadogLambda.addLambdaFunctions([hello], stack);
    datadogLambda.overrideGitMetadata("fake-sha");
    datadogLambda.addLambdaFunctions([goodbye], stack);

    Template.fromStack(stack).resourceCountIs("AWS::Lambda::Function", 2);
    Template.fromStack(stack).allResourcesProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.commit\\.sha:fake-sha"),
        },
      },
    });
    Template.fromStack(stack).allResourcesProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.repository_url:"),
        },
      },
    });
  });

  it("does not override when not called", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
    });
    datadogLambda.addLambdaFunctions([hello], stack);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.commit\\.sha:"),
        },
      },
    });
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.repository_url:"),
        },
      },
    });
  });

  it("overrides using context", () => {
    const app = new App({
      context: {
        "datadog-lambda.git-commit-sha-override": "fake-sha",
      },
    });
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
    });

    datadogLambda.addLambdaFunctions([hello], stack);
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: Match.stringLikeRegexp("git\\.commit\\.sha:fake-sha"),
        },
      },
    });
  });
});

describe("setEnvironment", () => {
  it("merges global, per-function, and source code integration tags by key", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const goodbye = new lambda.Function(stack, "GoodbyeHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "goodbye.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: false,
      flushMetricsToLogs: false,
      logLevel: "debug",
      tags: "env:prod,team:serverless,git.commit.sha:global",
    });
    datadogLambda.overrideGitMetadata("fake-sha", "fake-url");
    datadogLambda.setEnvironment(hello, DD_TAGS, "service:hello,team:payments,git.commit.sha:function");
    datadogLambda.setEnvironment(goodbye, DD_TAGS, "service:goodbye");
    datadogLambda.addLambdaFunctions([hello, goodbye], stack);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Handler: "/opt/nodejs/node_modules/datadog-lambda-js/handler.handler",
      Environment: {
        Variables: {
          [DD_TAGS]: "env:prod,service:hello,team:payments,git.commit.sha:fake-sha,git.repository_url:fake-url",
        },
      },
    });
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          DD_LAMBDA_HANDLER: "goodbye.handler",
          [DD_TAGS]: "env:prod,team:serverless,service:goodbye,git.commit.sha:fake-sha,git.repository_url:fake-url",
        },
      },
    });
  });

  it("preserves tag values containing colons and malformed tags", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      sourceCodeIntegration: false,
      tags: "endpoint:https://example.com,unstructured",
    });
    datadogLambda.setEnvironment(hello, DD_TAGS, "team:serverless");
    datadogLambda.addLambdaFunctions([hello], stack);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          [DD_TAGS]: "endpoint:https://example.com,unstructured,team:serverless",
        },
      },
    });
  });

  it("does not override a tracked value with a construct default", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      apiKey: "ABC",
      enableDatadogTracing: true,
      flushMetricsToLogs: false,
    });
    datadogLambda.setEnvironment(hello, "DD_TRACE_ENABLED", "false");
    datadogLambda.addLambdaFunctions([hello], stack);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          DD_TRACE_ENABLED: "false",
        },
      },
    });
  });

  it("shares tracked values between singleton declarations with the same UUID", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const first = new lambda.SingletonFunction(stack, "First", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
      uuid: "f21a2d33-8ef9-4e38-8af6-9dc39dd63f12",
    });
    const second = new lambda.SingletonFunction(stack, "Second", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
      uuid: "f21a2d33-8ef9-4e38-8af6-9dc39dd63f12",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      enableDatadogTracing: true,
      sourceCodeIntegration: false,
    });
    datadogLambda.setEnvironment(first, "DD_TRACE_ENABLED", "false");
    datadogLambda.addLambdaFunctions([second], stack);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          DD_TRACE_ENABLED: "false",
        },
      },
    });
  });

  it("lets an unconditional construct setting override a tracked value", () => {
    const app = new App();
    const stack = new Stack(app, "stack");
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      nodeLayerVersion: NODE_LAYER_VERSION,
      env: "global",
    });
    datadogLambda.setEnvironment(hello, "DD_ENV", "function");
    datadogLambda.addLambdaFunctions([hello], stack);

    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: {
          DD_ENV: "global",
        },
      },
    });
  });
});

describe("low memory warning", () => {
  const lowMemoryWarning = (name: string, memory: number) =>
    Match.stringLikeRegexp(
      `^Function ${name} has ${memory} MB of memory, below the recommended minimum of 256 MB \\(lambda_low_memory\\)\\. The Datadog Lambda Extension and tracer add memory overhead \\(about 70 MB for Python\\), which can cause out-of-memory errors and timeouts\\. Increase the function's memory to at least 256 MB, or set suppressLowMemoryWarning to true to silence this warning\\.`,
    );
  const anyLowMemoryWarning = Match.stringLikeRegexp("lambda_low_memory");

  function setup(
    functionProps: Partial<lambda.FunctionProps> = {},
    suppressLowMemoryWarning?: boolean,
  ): { stack: Stack; hello: lambda.Function } {
    const app = new App();
    const stack = new Stack(app, "stack", { env: { region: "us-east-1" } });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.PYTHON_3_12,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
      ...functionProps,
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      pythonLayerVersion: 100,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "1234",
      suppressLowMemoryWarning,
    });
    datadogLambda.addLambdaFunctions([hello]);
    return { stack, hello };
  }

  it("warns when memory is below 256 MB and still instruments the function", () => {
    const { stack } = setup({ memorySize: 128, functionName: "my-small-fn" });
    Annotations.fromStack(stack).hasWarning("/stack/HelloHandler", lowMemoryWarning("my-small-fn", 128));
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Handler: "datadog_lambda.handler.handler",
      Layers: Match.arrayWith([Match.stringLikeRegexp("Datadog-Extension")]),
    });
  });

  it("warns at 255 MB", () => {
    const { stack } = setup({ memorySize: 255 });
    Annotations.fromStack(stack).hasWarning("/stack/HelloHandler", lowMemoryWarning("stack/HelloHandler", 255));
  });

  it("does not warn at 256 MB", () => {
    const { stack } = setup({ memorySize: 256 });
    Annotations.fromStack(stack).hasNoWarning("*", anyLowMemoryWarning);
  });

  it("warns when memory is not set, since the default is 128 MB", () => {
    const { stack } = setup();
    Annotations.fromStack(stack).hasWarning("/stack/HelloHandler", lowMemoryWarning("stack/HelloHandler", 128));
  });

  it("does not warn when memory is an unresolved token", () => {
    const app = new App();
    const stack = new Stack(app, "stack", { env: { region: "us-east-1" } });
    const hello = new lambda.Function(stack, "HelloHandler", {
      runtime: lambda.Runtime.PYTHON_3_12,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    });
    (hello.node.defaultChild as lambda.CfnFunction).memorySize = Token.asNumber(Fn.ref("MemoryParam"));
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      pythonLayerVersion: 100,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "1234",
    });
    datadogLambda.addLambdaFunctions([hello]);
    Annotations.fromStack(stack).hasNoWarning("*", anyLowMemoryWarning);
  });

  it("does not warn when suppressLowMemoryWarning is true", () => {
    const { stack } = setup({ memorySize: 128 }, true);
    Annotations.fromStack(stack).hasNoWarning("*", anyLowMemoryWarning);
    Template.fromStack(stack).hasResourceProperties("AWS::Lambda::Function", {
      Handler: "datadog_lambda.handler.handler",
    });
  });

  it("warns for low-memory SingletonFunctions", () => {
    const app = new App();
    const stack = new Stack(app, "stack", { env: { region: "us-east-1" } });
    const singleton = new lambda.SingletonFunction(stack, "Singleton", {
      uuid: "00000000-0000-0000-0000-000000000000",
      runtime: lambda.Runtime.PYTHON_3_12,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
      memorySize: 128,
    });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      pythonLayerVersion: 100,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "1234",
    });
    datadogLambda.addLambdaFunctions([singleton]);
    Annotations.fromStack(stack).hasWarning("/stack/Singleton", lowMemoryWarning("stack/Singleton", 128));
  });

  it("checks each function across multiple addLambdaFunctions calls", () => {
    const app = new App();
    const stack = new Stack(app, "stack", { env: { region: "us-east-1" } });
    const props = {
      runtime: lambda.Runtime.PYTHON_3_12,
      code: lambda.Code.fromInline("test"),
      handler: "hello.handler",
    };
    const big = new lambda.Function(stack, "Big", { ...props, memorySize: 1024 });
    const small = new lambda.Function(stack, "Small", { ...props, memorySize: 128 });
    const datadogLambda = new DatadogLambda(stack, "Datadog", {
      pythonLayerVersion: 100,
      extensionLayerVersion: EXTENSION_LAYER_VERSION,
      apiKey: "1234",
    });
    datadogLambda.addLambdaFunctions([big]);
    datadogLambda.addLambdaFunctions([small]);
    const annotations = Annotations.fromStack(stack);
    annotations.hasNoWarning("/stack/Big", anyLowMemoryWarning);
    annotations.hasWarning("/stack/Small", lowMemoryWarning("stack/Small", 128));
  });
});
