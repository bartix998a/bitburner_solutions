import { WINDOW_SIZE } from "./classes"
import { assert, assertDefined } from "../qol";

function getRandomInt(max: number) {
  return Math.floor(Math.random() * max);
}

let current_time = 0;

export interface NSWrapper extends NS {

}

export class NSWrapper implements NSWrapper {
  moneyProportion: number;
  activeProcesses: Array<[start: number, end: number, type: "grow" | "weaken" | "hack", effect: number, host: string, threads: number]> = [];
  hosts : Map<string, Server> = new Map<string, Server>()

  updateProcesses() : void {
    this.activeProcesses
    .filter((a) => a[1] <= current_time)
    .forEach((a) => {
      let tmp = this.hosts.get(a[4]);
      assertDefined(tmp)
      tmp.ramUsed -= 2 * a[5]
    })

    this.activeProcesses = this.activeProcesses.filter((a) => a[1] < current_time)
    return
  }

  constructor(ns: NS, proportion = 1) {
    Object.assign(this, ns);
    this.moneyProportion = proportion

    this.getServer = (host? :string) => {
      ns.print("Getting " + host)
      const server = ns.getServer(host);
      server.moneyAvailable = server.moneyMax !== undefined ? this.moneyProportion * server.moneyMax : undefined
      server.ramUsed = 0
      this.hosts.getOrInsert(server.hostname, server);

      return server;
    }

    this.sleep = (millis?) => {
      ns.print("sleeping " + (String(millis) ?? "0"))
      return new Promise(() => {return true});
    }

    // We assume that we only call 2GB scripts, may redo for some other testing setups
    this.exec = (script: string, host: string, threadOrOptions?: number | RunOptions, ...args: ScriptArg[]) => {
      ns.print("Creating " + script + " on host " + host);
      ns.print("threads " + String(threadOrOptions))
      ns.print("Args " + args.map((a) => String(a)).reduce((a,b) => a + " " + b))

      let exec_time = 0;
      let end = 0;
      let effect = 0;
      const server = ns.getServer(host);
      let host_server : Server;
      if (this.hosts.has(host)) {
        const tmp = this.hosts.get(host)
        assertDefined(tmp)
        host_server = tmp
      } else {
        host_server = ns.getServer(host);
        host_server.ramUsed = 0;

        if (host_server.moneyMax !== undefined) {
          host_server.moneyAvailable = host_server.moneyMax
        }
      }

      const threads = threadOrOptions ?? 1;
      assert(typeof threads === "number")
      assert(Number.isInteger(threads));
      assert(2 * (host_server.maxRam - host_server.ramUsed) >= threads);

      assertDefined(server.hackDifficulty);
      assertDefined(server.minDifficulty);
      server.hackDifficulty = server.minDifficulty;

      assertDefined(server.moneyAvailable);
      assertDefined(server.moneyMax)
      server.moneyAvailable = server.moneyMax;
      

      const filtered_elements = args
      .map((a) => String(a))
      .filter((a) => ["grow", "weaken", 'hack'].indexOf(a) > -1);
      
      assert(filtered_elements.length === 1)
      let element = filtered_elements[0]
      assert(element === "grow" || element === "weaken" || element === "hack")

      switch (filtered_elements[0]) {
        case "grow":
          exec_time = ns.formulas.hacking.growTime(server, ns.getPlayer());
          effect = ns.formulas.hacking.growPercent(server, threads, ns.getPlayer());
          break;

        case "weaken":
          exec_time = ns.formulas.hacking.weakenTime(server, ns.getPlayer());
          effect = ns.weakenAnalyze(threads);
          break;

        case "hack":
          exec_time = ns.formulas.hacking.hackTime(server, ns.getPlayer());
          effect = threads * ns.formulas.hacking.hackPercent(server, ns.getPlayer());
          break;
      }

      end = Math.floor(exec_time / WINDOW_SIZE) 
      + ((exec_time / WINDOW_SIZE - Math.floor(exec_time / WINDOW_SIZE) < 0.5) ? 0 : 1);
      
      this.activeProcesses.concat([current_time, end, element, effect, host, threads])
      
      assert(this)

      return 0;
    }
  }
}

export interface DateWrapper extends DateConstructor {
  ns: NSWrapper;
}

export class DateWrapper implements DateWrapper {
  ns: NSWrapper;

  constructor(ns: NSWrapper) {
    this.ns = ns;
  }

  now() : number {
    const result = (current_time - 1) * (WINDOW_SIZE / 2) + getRandomInt((WINDOW_SIZE / 2) - 1)
    current_time++;
    this.ns.updateProcesses();
    this.ns.print("Percieved time " + String(result))
    return result;
  }
}