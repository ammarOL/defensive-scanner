import net from "node:net";
import { SAFE_PORTS } from "@/lib/config";

export type PortResult = {
  port: number;
  state: "open" | "closed";
  latencyMs: number;
};

export async function probePort(hostname: string, port: number, timeoutMs = 1500): Promise<PortResult> {
  const startedAt = Date.now();

  return new Promise((resolve) => {
    const socket = new net.Socket();

    const finish = (state: "open" | "closed") => {
      socket.destroy();
      resolve({
        port,
        state,
        latencyMs: Date.now() - startedAt,
      });
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish("open"));
    socket.once("timeout", () => finish("closed"));
    socket.once("error", () => finish("closed"));
    socket.connect(port, hostname);
  });
}

export async function runPortScan(hostname: string): Promise<PortResult[]> {
  const probes = SAFE_PORTS.map((port) => probePort(hostname, port));
  return Promise.all(probes);
}
