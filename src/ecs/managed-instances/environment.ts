/*
 * Unless explicitly stated otherwise all files in this repository are licensed
 * under the Apache License Version 2.0.
 *
 * This product includes software developed at Datadog (https://www.datadoghq.com/).
 * Copyright 2020-2026 Datadog, Inc.
 */

import log from "loglevel";
import { ContainerCriSocketPath, ManagedInstancesDefaultEnvVars } from "./constants";
import { DatadogECSManagedInstancesProps } from "./interfaces";
import * as versionJson from "../../../version.json";
import { EnvVarManager } from "../environment";
import { toAgentTags } from "../utils";

export class ManagedInstancesEnvVarManager extends EnvVarManager {
  constructor(props: DatadogECSManagedInstancesProps, isSocketRequired: boolean, isProtocolRequired: boolean) {
    super(ManagedInstancesDefaultEnvVars);

    this.addAll(props.environmentVariables);

    this.add("DD_INSTALL_INFO_TOOL", "cdk");
    this.add("DD_INSTALL_INFO_TOOL_VERSION", "datadog-cdk-constructs/ecs-managed-instances");
    this.add("DD_INSTALL_INFO_INSTALLER_VERSION", versionJson.version);

    this.add("DD_API_KEY", props.apiKey);
    this.add("DD_SITE", props.site);
    this.add("DD_ENV", props.env);
    this.add("DD_SERVICE", props.service);
    this.add("DD_VERSION", props.version);
    this.add("DD_CHECKS_TAG_CARDINALITY", props.checksCardinality);
    this.add("DD_CRI_SOCKET_PATH", ContainerCriSocketPath);
    if (props.globalTags && this.retrieve("DD_TAGS")) {
      log.debug(
        "Global tags (DD_TAGS) are set in both the environment variable" +
          "and the props. The environment variable will be overwritten.",
      );
    }
    if (props.globalTags !== undefined) {
      this.add("DD_TAGS", toAgentTags(props.globalTags));
    }
    this.add("DD_CLUSTER_NAME", props.clusterName);

    if (props.dogstatsd!.isEnabled && props.dogstatsd!.isOriginDetectionEnabled) {
      this.add("DD_DOGSTATSD_ORIGIN_DETECTION", "true");
      this.add("DD_DOGSTATSD_ORIGIN_DETECTION_CLIENT", "true");
    }
    this.add("DD_DOGSTATSD_TAG_CARDINALITY", props.dogstatsd!.dogstatsdCardinality);

    // The Agent enables APM and DogStatsD by default, so disabled features are set explicitly.
    this.add("DD_APM_ENABLED", props.apm!.isEnabled ? "true" : "false");
    this.add("DD_USE_DOGSTATSD", props.dogstatsd!.isEnabled ? "true" : "false");

    this.add("DD_ECS_TASK_COLLECTION_ENABLED", props.orchestratorExplorer!.isEnabled ? "true" : "false");
    if (props.orchestratorExplorer!.url !== undefined) {
      this.add("DD_ORCHESTRATOR_EXPLORER_ORCHESTRATOR_DD_URL", props.orchestratorExplorer!.url);
    }

    if (props.processCollection!.isEnabled) {
      this.add("DD_PROCESS_CONFIG_PROCESS_COLLECTION_ENABLED", "true");
    }

    if (props.networkMonitoring!.isEnabled) {
      this.add("DD_SYSTEM_PROBE_NETWORK_ENABLED", "true");
    }

    // The Agent tails the logs of every container that uses the json-file log
    // driver, from the log driver volume the construct mounts.
    if (props.logCollection?.isEnabled) {
      this.add("DD_LOGS_ENABLED", "true");
      // A user value is kept so collect-all can be turned off in favor of Autodiscovery labels.
      if (props.environmentVariables?.DD_LOGS_CONFIG_CONTAINER_COLLECT_ALL === undefined) {
        this.add("DD_LOGS_CONFIG_CONTAINER_COLLECT_ALL", "true");
      }
    }

    // TCP fallback: the Agent must accept non-local traffic from application
    // containers that reach it over the daemon bridge.
    if (isProtocolRequired) {
      if (props.dogstatsd!.isEnabled && !props.dogstatsd!.isSocketEnabled) {
        this.add("DD_DOGSTATSD_NON_LOCAL_TRAFFIC", "true");
      }
      if (props.apm!.isEnabled && !props.apm!.isSocketEnabled) {
        this.add("DD_APM_NON_LOCAL_TRAFFIC", "true");
      }
    }

    if (isSocketRequired) {
      if (props.dogstatsd!.isEnabled && props.dogstatsd!.isSocketEnabled) {
        this.add("DD_DOGSTATSD_URL", "unix:///var/run/datadog/dsd.socket");
      }
      if (props.apm!.isEnabled && props.apm!.isSocketEnabled) {
        this.add("DD_TRACE_AGENT_URL", "unix:///var/run/datadog/apm.socket");
      }
    }
  }
}
