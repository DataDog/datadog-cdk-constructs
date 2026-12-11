/*
 * Unless explicitly stated otherwise all files in this repository are licensed
 * under the Apache License Version 2.0.
 *
 * This product includes software developed at Datadog (https://www.datadoghq.com/).
 * Copyright 2020-2026 Datadog, Inc.
 */

import * as path from "path";
import log from "loglevel";
import {
  JsonFileLogsContainerPath,
  JsonFileLogsVolumeName,
  ManagedContainerPaths,
  ManagedVolumeNames,
} from "./constants";
import { DatadogECSManagedInstancesProps } from "./interfaces";
import { DatadogECSManagedInstancesInternalProps } from "./internal.interfaces";

export function mergeManagedInstancesProps(
  lowerPrecedence: DatadogECSManagedInstancesProps,
  higherPrecedence: DatadogECSManagedInstancesProps | undefined,
): DatadogECSManagedInstancesProps {
  if (higherPrecedence === undefined) {
    return lowerPrecedence;
  }

  const newProps = {
    ...lowerPrecedence,
    ...higherPrecedence,
  };

  newProps.apm = {
    ...lowerPrecedence.apm,
    ...higherPrecedence.apm,
  };
  newProps.dogstatsd = {
    ...lowerPrecedence.dogstatsd,
    ...higherPrecedence.dogstatsd,
  };
  newProps.orchestratorExplorer = {
    ...lowerPrecedence.orchestratorExplorer,
    ...higherPrecedence.orchestratorExplorer,
  };
  newProps.logCollection = {
    ...lowerPrecedence.logCollection,
    ...higherPrecedence.logCollection,
  };
  newProps.networkMonitoring = {
    ...lowerPrecedence.networkMonitoring,
    ...higherPrecedence.networkMonitoring,
  };
  newProps.processCollection = {
    ...lowerPrecedence.processCollection,
    ...higherPrecedence.processCollection,
  };
  newProps.deploymentConfiguration = {
    ...lowerPrecedence.deploymentConfiguration,
    ...higherPrecedence.deploymentConfiguration,
    alarms: {
      ...lowerPrecedence.deploymentConfiguration?.alarms,
      ...higherPrecedence.deploymentConfiguration?.alarms,
    },
  };

  return newProps;
}

// Docker treats "/a/b/", "/a//b" and "/a/./b" as the same mount target as "/a/b".
function normalizeContainerPath(containerPath: string): string {
  const normalized = path.posix.normalize(containerPath);
  // normalize() collapses repeated slashes, so at most one trailing slash remains.
  return normalized.length > 1 && normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;
}

export function validateECSManagedInstancesProps(props: DatadogECSManagedInstancesInternalProps): void {
  if (process.env.DD_CDK_BYPASS_VALIDATION) {
    log.debug("Bypassing props validation...");
    return;
  }

  if (props.family === undefined || props.family === "") {
    throw new Error("The `family` property must be defined.");
  }

  // The Agent needs writable directories (configuration, temp, run), and a
  // daemon task has no sibling containers to depend on the Agent.
  if (props.readOnlyRootFilesystem) {
    throw new Error("The `readOnlyRootFilesystem` property is not supported in daemon mode on ECS Managed Instances.");
  }
  if (props.isDatadogDependencyEnabled) {
    throw new Error(
      "The `isDatadogDependencyEnabled` property is not supported in daemon mode on ECS Managed Instances, " +
        "since the daemon task contains only the Datadog Agent container.",
    );
  }

  // With log collection on, the construct also manages the json-file log
  // driver volume and its mount point, so user volumes cannot reuse them.
  const isLogCollectionEnabled = props.logCollection?.isEnabled === true;
  const managedVolumeNames = isLogCollectionEnabled
    ? [...ManagedVolumeNames, JsonFileLogsVolumeName]
    : ManagedVolumeNames;
  const managedContainerPaths = isLogCollectionEnabled
    ? [...ManagedContainerPaths, JsonFileLogsContainerPath]
    : ManagedContainerPaths;

  const seenVolumeNames = new Set<string>();
  const seenContainerPaths = new Set<string>(managedContainerPaths.map(normalizeContainerPath));
  for (const volume of props.volumes ?? []) {
    if (!/^[a-zA-Z0-9_-]{1,255}$/.test(volume.name)) {
      throw new Error(
        `Invalid volume name "${volume.name}". Use letters, numbers, underscores and hyphens, up to 255 characters.`,
      );
    }
    if (managedVolumeNames.includes(volume.name)) {
      throw new Error(
        `The volume name "${volume.name}" is used by a volume this construct manages. ` +
          `Choose a name other than: ${managedVolumeNames.join(", ")}.`,
      );
    }
    if (seenVolumeNames.has(volume.name)) {
      throw new Error(`The volume name "${volume.name}" is used more than once.`);
    }
    seenVolumeNames.add(volume.name);

    if (!volume.hostPath.startsWith("/")) {
      throw new Error(`The \`hostPath\` of volume "${volume.name}" must be an absolute path.`);
    }
    const containerPath = volume.containerPath ?? volume.hostPath;
    if (!containerPath.startsWith("/")) {
      throw new Error(`The \`containerPath\` of volume "${volume.name}" must be an absolute path.`);
    }
    const normalizedContainerPath = normalizeContainerPath(containerPath);
    if (seenContainerPaths.has(normalizedContainerPath)) {
      throw new Error(
        `The container path "${containerPath}" of volume "${volume.name}" is already mounted in the Datadog Agent container.`,
      );
    }
    seenContainerPaths.add(normalizedContainerPath);
  }

  if (props.createDaemon) {
    if (props.clusterArn === undefined) {
      throw new Error("The `clusterArn` property must be provided when `createDaemon` is true.");
    }
    if (props.capacityProviderArns === undefined || props.capacityProviderArns.length === 0) {
      throw new Error(
        "The `capacityProviderArns` property must contain at least one ARN when `createDaemon` is true. " +
          "ECS Managed Daemons only run on ECS Managed Instances capacity providers.",
      );
    }
  }
}
