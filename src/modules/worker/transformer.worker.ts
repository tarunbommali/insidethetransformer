/// <reference lib="webworker" />

import { WorkerRequest } from "../shared/types";
import { MiniatureTransformerEngine } from "../transformer/engine";
import { dispatchWorkerRequest } from "./dispatcher";

const engine = new MiniatureTransformerEngine();

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (!request) return;
  const response = await dispatchWorkerRequest(engine, request);
  self.postMessage(response);
};
