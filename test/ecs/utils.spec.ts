import * as cdk from "aws-cdk-lib";
import { Annotations, Match } from "aws-cdk-lib/assertions";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";
import { AgentTagsCommaWarningId, GlobalTagsWhitespaceWarningId } from "../../src/ecs/constants";
import {
  validateECSBaseProps,
  isOperatingSystemLinux,
  getSecretApiKey,
  addCdkConstructVersionTag,
  addGlobalTagsWarnings,
  toAgentTags,
} from "../../src/ecs/utils";

describe("utils", () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let scope: Construct;
  let task: ecs.TaskDefinition;

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, "TestStack");
    scope = new Construct(stack, "TestScope");
    task = new ecs.TaskDefinition(scope, "TestTask", {
      compatibility: ecs.Compatibility.FARGATE,
      cpu: "256",
      memoryMiB: "512",
    });
  });

  describe("validateECSBaseProps", () => {
    it("should not throw an error for valid props", () => {
      const props = {
        site: "datadoghq.com",
        dogstatsd: {},
        apm: {},
        cws: {},
        registry: "public.ecr.aws/datadog/agent",
        imageVersion: "latest",
      };
      expect(() => validateECSBaseProps(props)).not.toThrow();
    });

    it("should throw an error if site is invalid", () => {
      const props = {
        site: "invalid-site",
        dogstatsd: {},
        apm: {},
        cws: {},
        registry: "public.ecr.aws/datadog/agent",
        imageVersion: "latest",
      };
      expect(() => validateECSBaseProps(props)).toThrow();
    });

    it("should throw an error if a feature (dogstatsd) is undefined", () => {
      const props = {
        site: "datadoghq.com",
        apm: {},
        cws: {},
        registry: "public.ecr.aws/datadog/agent",
        imageVersion: "latest",
      };
      expect(() => validateECSBaseProps(props)).toThrow();
    });

    it("should throw an error if registry is undefined", () => {
      const props = {
        site: "datadoghq.com",
        dogstatsd: {},
        apm: {},
        cws: {},
        imageVersion: "latest",
      };
      expect(() => validateECSBaseProps(props)).toThrow();
    });

    it("should throw an error if imageVersion is undefined", () => {
      const props = {
        site: "datadoghq.com",
        dogstatsd: {},
        apm: {},
        cws: {},
        registry: "public.ecr.aws/datadog/agent",
      };
      expect(() => validateECSBaseProps(props)).toThrow();
    });

    it("should throw an error if datadog dependency is enabled but health check is not defined", () => {
      const props = {
        site: "datadoghq.com",
        dogstatsd: {},
        apm: {},
        cws: {},
        registry: "public.ecr.aws/datadog/agent",
        imageVersion: "latest",
        isDatadogDependencyEnabled: true,
      };
      expect(() => validateECSBaseProps(props)).toThrow();
    });
  });

  describe("isOperatingSystemLinux", () => {
    it("should return true if runtimePlatform is undefined", () => {
      const props = {};
      expect(isOperatingSystemLinux(props)).toBe(true);
    });

    it("should return true if operatingSystemFamily is undefined", () => {
      const props = { runtimePlatform: {} };
      expect(isOperatingSystemLinux(props)).toBe(true);
    });

    it("should return true if operatingSystemFamily is Linux", () => {
      const props = {
        runtimePlatform: {
          operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
        },
      };
      expect(isOperatingSystemLinux(props)).toBe(true);
    });

    it("should return false if operatingSystemFamily is not Linux", () => {
      const props = {
        runtimePlatform: {
          operatingSystemFamily: ecs.OperatingSystemFamily.WINDOWS_SERVER_2019_CORE,
        },
      };
      expect(isOperatingSystemLinux(props)).toBe(false);
    });
  });

  describe("getSecretApiKey", () => {
    it("should return a secret from SecretsManager if apiKeySecret is provided", () => {
      const secret = secretsmanager.Secret.fromSecretNameV2(scope, "TestSecret", "test-secret");
      const props = { apiKeySecret: secret };
      const result = getSecretApiKey(scope, props);
      expect(result).toBeDefined();
      expect(result?.arn).toBe(secret.secretArn);
    });

    it("should return a secret field from SecretsManager if apiKeySecretField is provided", () => {
      const secret = secretsmanager.Secret.fromSecretNameV2(scope, "TestSecretWithField", "test-secret");
      const props = { apiKeySecret: secret, apiKeySecretField: "key" };
      const result = getSecretApiKey(scope, props);
      expect(result).toBeDefined();
      expect(result?.arn).toBe(`${secret.secretArn}:key::`);
    });

    it("should return a secret from ARN if apiKeySecretArn is provided", () => {
      const props = { apiKeySecretArn: "arn:aws:secretsmanager:region:account-id:secret:test-secret-AbCdEf" };
      const result = getSecretApiKey(scope, props);
      expect(result).toBeDefined();
      expect(result?.arn).toBe("arn:aws:secretsmanager:region:account-id:secret:test-secret-AbCdEf");
    });

    it("should return a secret field from ARN if apiKeySecretField is provided", () => {
      const props = {
        apiKeySecretArn: "arn:aws:secretsmanager:region:account-id:secret:test-secret-AbCdEf",
        apiKeySecretField: "key",
      };
      const result = getSecretApiKey(scope, props);
      expect(result).toBeDefined();
      expect(result?.arn).toBe("arn:aws:secretsmanager:region:account-id:secret:test-secret-AbCdEf:key::");
    });

    it("should return a secret from SSM parameter if apiKeySsmArn is provided", () => {
      const props = { apiKeySsmArn: "/datadog/api_key" };
      const result = getSecretApiKey(scope, props);
      expect(result).toBeDefined();
    });

    it.each([
      "arn:aws:ssm:us-east-1:123456789012:parameter/datadog/api_key",
      "arn:aws:ssm:us-east-1:123456789012:parameter/datadog_api_key",
    ])("should return a secret from SSM parameter if apiKeySsmArn is the ARN %s", (apiKeySsmArn) => {
      const envStack = new cdk.Stack(new cdk.App(), "EnvStack", {
        env: { account: "123456789012", region: "us-east-1" },
      });
      const result = getSecretApiKey(envStack, { apiKeySsmArn });
      expect(result?.arn).toBe(apiKeySsmArn);
    });

    it("should return undefined if no secret is provided", () => {
      const props = {};
      const result = getSecretApiKey(scope, props);
      expect(result).toBeUndefined();
    });
  });

  describe("addCdkConstructVersionTag", () => {
    it("should add a CDK construct version tag to the task", () => {
      addCdkConstructVersionTag(task);
      const template = cdk.assertions.Template.fromStack(stack);
      template.hasResourceProperties("AWS::ECS::TaskDefinition", {
        Tags: [
          {
            Key: "dd_cdk_construct",
            Value: `v${require("../../version.json").version}`,
          },
        ],
      });
    });
  });

  describe("toAgentTags", () => {
    it.each([
      ["env:prod,team:payments", "env:prod team:payments"],
      ["env:prod, team:payments", "env:prod  team:payments"],
      ["env:prod", "env:prod"],
      ["env:prod,", "env:prod "],
      ["", ""],
      ['["env:prod","team:payments"]', '["env:prod","team:payments"]'],
      [' ["env:prod", "team:payments"]', ' ["env:prod", "team:payments"]'],
    ])("converts %p to %p", (globalTags, expected) => {
      expect(toAgentTags(globalTags)).toEqual(expected);
    });

    it("converts a token with CloudFormation functions", () => {
      const param = new cdk.CfnParameter(stack, "Tags");
      const agentTags = toAgentTags(param.valueAsString);
      expect(stack.resolve(agentTags)).toEqual({ "Fn::Join": [" ", { "Fn::Split": [",", { Ref: "Tags" }] }] });
    });

    it("converts a token inside literal tags with CloudFormation functions", () => {
      const param = new cdk.CfnParameter(stack, "Env");
      const agentTags = toAgentTags(`env:${param.valueAsString},team:payments`);
      expect(stack.resolve(agentTags)).toEqual({
        "Fn::Join": [" ", { "Fn::Split": [",", { "Fn::Join": ["", ["env:", { Ref: "Env" }, ",team:payments"]] }] }],
      });
    });
  });

  describe("addGlobalTagsWarnings", () => {
    const warning = (id: string) => Match.stringLikeRegexp(`\\[ack: ${id}\\]`);

    it.each(["env:prod,team:payments", "env:prod, team:payments", "env:prod"])(
      "does not warn for comma-separated global tags %p",
      (globalTags) => {
        addGlobalTagsWarnings(scope, { globalTags, environmentVariables: { DD_TAGS: "a:1,b:2" } });
        Annotations.fromStack(stack).hasNoWarning("*", Match.anyValue());
      },
    );

    it.each(["env:prod team:payments", "env:prod,team:Data Platform"])(
      "warns when a global tags item in %p contains whitespace",
      (globalTags) => {
        addGlobalTagsWarnings(scope, { globalTags });
        Annotations.fromStack(stack).hasWarning("*", warning(GlobalTagsWhitespaceWarningId));
      },
    );

    it.each([
      ["a token", (param: cdk.CfnParameter) => param.valueAsString],
      ["a token inside literal tags", (param: cdk.CfnParameter) => `env:${param.valueAsString},team:payments`],
    ])("does not warn when global tags contain %s", (_, globalTags) => {
      const param = new cdk.CfnParameter(stack, "Tags");
      addGlobalTagsWarnings(scope, { globalTags: globalTags(param) });
      Annotations.fromStack(stack).hasNoWarning("*", Match.anyValue());
    });

    it("warns when DD_TAGS in environmentVariables contains commas and global tags are not set", () => {
      addGlobalTagsWarnings(scope, { environmentVariables: { DD_TAGS: "env:prod,team:payments" } });
      Annotations.fromStack(stack).hasWarning("*", warning(AgentTagsCommaWarningId));
    });

    it.each([
      [{ globalTags: '["env:prod", "team:Data Platform"]' }],
      [{ environmentVariables: { DD_TAGS: '["env:prod","team:payments"]' } }],
    ])("does not warn for a JSON array of tags in %p", (props) => {
      addGlobalTagsWarnings(scope, props);
      Annotations.fromStack(stack).hasNoWarning("*", Match.anyValue());
    });

    it("does not warn when DD_TAGS in environmentVariables is whitespace-separated", () => {
      addGlobalTagsWarnings(scope, { environmentVariables: { DD_TAGS: "env:prod team:payments" } });
      Annotations.fromStack(stack).hasNoWarning("*", Match.anyValue());
    });
  });
});
