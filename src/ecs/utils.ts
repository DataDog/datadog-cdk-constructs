/*
 * Unless explicitly stated otherwise all files in this repository are licensed
 * under the Apache License Version 2.0.
 *
 * This product includes software developed at Datadog (https://www.datadoghq.com/).
 * Copyright 2020-2026 Datadog, Inc.
 */

import { Annotations, Fn, Tags, Token } from "aws-cdk-lib";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as iam from "aws-cdk-lib/aws-iam";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as ssm from "aws-cdk-lib/aws-ssm";
import { Construct } from "constructs";
import log from "loglevel";
import { AgentTagsCommaWarningId, GlobalTagsWhitespaceWarningId } from "./constants";
import { DatadogECSBaseProps } from "./interfaces";
import * as versionJson from "../../version.json";
import { invalidSiteError, siteList, TagKeys } from "../constants";

/**
 * Verifies that the provided props are valid for the Datadog ECS construct.
 */
export function validateECSBaseProps(props: DatadogECSBaseProps): void {
  if (process.env.DD_CDK_BYPASS_VALIDATION) {
    log.debug("Bypassing props validation...");
    return;
  }

  // Valid site URL
  if (
    props.site !== undefined &&
    !siteList.includes(props.site.toLowerCase()) &&
    !(props.site.startsWith("${Token[") && props.site.endsWith("]}"))
  ) {
    throw new Error(invalidSiteError);
  }

  // Agent feature configurations must all be defined
  if (props.dogstatsd === undefined) {
    throw new Error("The `dogstatsd` property must be defined.");
  }
  if (props.apm === undefined) {
    throw new Error("The `apm` property must be defined.");
  }

  // Agent container configuration validation
  if (props.registry === undefined) {
    throw new Error("The `registry` property must be defined.");
  }
  if (props.imageVersion === undefined) {
    throw new Error("The `imageVersion` property must be defined.");
  }

  // Health check validation
  if (props.isDatadogDependencyEnabled && props.datadogHealthCheck === undefined) {
    throw new Error("The `datadogHealthCheck` property must be defined when `isDatadogDependencyEnabled` is true.");
  }
  if (props.isDatadogDependencyEnabled && props.datadogHealthCheck!.command === undefined) {
    throw new Error("The `command` property must be defined in `datadogHealthCheck`.");
  }
}

export function isOperatingSystemLinux(props: ecs.FargateTaskDefinitionProps | undefined): boolean {
  if (props === undefined) {
    return true;
  }

  if (props.runtimePlatform === undefined) {
    return true;
  }

  if (props.runtimePlatform.operatingSystemFamily === undefined) {
    return true;
  }

  return props.runtimePlatform.operatingSystemFamily.isLinux();
}

export function isCpuArchitectureArm64(props: ecs.FargateTaskDefinitionProps | undefined): boolean {
  return props?.runtimePlatform?.cpuArchitecture?._cpuArchitecture === "ARM64";
}

export function configureEcsPolicies(task: ecs.TaskDefinition) {
  task.addToTaskRolePolicy(
    new iam.PolicyStatement({
      actions: ["ecs:ListClusters", "ecs:ListContainerInstances", "ecs:DescribeContainerInstances"],
      resources: ["*"],
    }),
  );
}

export function getSecretApiKey(scope: Construct, props: DatadogECSBaseProps): ecs.Secret | undefined {
  if (props.apiKeySecret) {
    return ecs.Secret.fromSecretsManager(props.apiKeySecret, props.apiKeySecretField);
  } else if (props.apiKeySecretArn) {
    const secret = secretsmanager.Secret.fromSecretCompleteArn(scope, "DatadogSecret", props.apiKeySecretArn);
    return ecs.Secret.fromSecretsManager(secret, props.apiKeySecretField);
  } else if (props.apiKeySsmArn?.startsWith("arn:")) {
    const parameter = ssm.StringParameter.fromStringParameterArn(scope, "DatadogParameter", props.apiKeySsmArn);
    return ecs.Secret.fromSsmParameter(parameter);
  } else if (props.apiKeySsmArn) {
    const parameter = ssm.StringParameter.fromStringParameterAttributes(scope, "DatadogParameter", {
      parameterName: props.apiKeySsmArn,
    });
    return ecs.Secret.fromSsmParameter(parameter);
  } else {
    return undefined;
  }
}

export function addCdkConstructVersionTag(task: ecs.TaskDefinition): void {
  log.debug(`Adding CDK Construct version tag: ${versionJson.version}`);
  Tags.of(task).add(TagKeys.CDK, `v${versionJson.version}`, {
    includeResourceTypes: ["AWS::ECS::TaskDefinition"],
  });
}

/**
 * Returns true for a JSON array of tags, which the Agent also accepts in DD_TAGS.
 */
function isJsonArrayTags(tags: string): boolean {
  return tags.trimStart().startsWith("[");
}

/**
 * Converts comma-separated global tags to the whitespace-separated format that the Agent reads from DD_TAGS.
 * A JSON array of tags is passed through unchanged. For a token, CloudFormation does the conversion at deploy time.
 */
export function toAgentTags(globalTags: string): string {
  if (isJsonArrayTags(globalTags)) {
    return globalTags;
  }
  if (Token.isUnresolved(globalTags)) {
    return Fn.join(" ", Fn.split(",", globalTags));
  }
  return globalTags.replace(/,/g, " ");
}

/**
 * Warns about global tags and DD_TAGS values that the construct can't format correctly for the Agent.
 */
export function addGlobalTagsWarnings(scope: Construct, props: DatadogECSBaseProps): void {
  const globalTags = props.globalTags;
  if (globalTags === undefined) {
    const agentTags = props.environmentVariables?.DD_TAGS;
    if (agentTags !== undefined && agentTags.includes(",") && !isJsonArrayTags(agentTags)) {
      Annotations.of(scope).addWarningV2(
        AgentTagsCommaWarningId,
        "DD_TAGS in `environmentVariables` contains commas, but the Datadog Agent separates tags with whitespace. Set `globalTags` instead, which accepts comma-separated tags.",
      );
    }
    return;
  }
  if (isJsonArrayTags(globalTags)) {
    return;
  }
  for (const tag of globalTags.split(",")) {
    if (/\S\s+\S/.test(tag)) {
      Annotations.of(scope).addWarningV2(
        GlobalTagsWhitespaceWarningId,
        `\`globalTags\` item "${tag.trim()}" contains whitespace. Separate tags with commas. Tag values can't contain whitespace.`,
      );
      return;
    }
  }
}
