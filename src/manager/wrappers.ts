import { WINDOW_SIZE } from "./classes"
import { assert, assertDefined } from "/qol";

function getRandomInt(max: number) {
  return Math.floor(Math.random() * max);
}

let current_time = 0;

export class NSWrapper implements NS {
  private moneyProportion: number;
  private activeProcesses: Array<[start: number, end: number, type: "grow" | "weaken" | "hack", effect: number]> = [];

  updateProcesses() : void {

    return
  }

  constructor(ns: NS, proportion = 1) {
    Object.assign(this, ns);
    this.moneyProportion = proportion

    this.getServer = (host? :string) => {
      const server = ns.getServer(host);
      server.moneyAvailable = server.moneyMax !== undefined ? this.moneyProportion * server.moneyMax : undefined
      return server;
    }

    this.sleep = (millis?) => {
      ns.print("sleeping " + (String(millis) ?? "0"))
      return new Promise(() => {return true});
    }

    this.exec = (script: string, host: string, threadOrOptions?: number | RunOptions, ...args: ScriptArg[]) => {
      ns.print("Creating " + script + " on host " + host);
      ns.print("threads " + String(threadOrOptions))
      ns.print("Args " + args.map((a) => String(a)).reduce((a,b) => a + " " + b))

      let exec_time = 0;
      let end = 0;
      let effect = 0;
      const server = ns.getServer(host);

      assertDefined(server.hackDifficulty);
      assertDefined(server.minDifficulty);
      server.hackDifficulty = server.minDifficulty;

      assertDefined(server.moneyAvailable);
      assertDefined(server.moneyMax)
      server.moneyAvailable = server.moneyMax;
      

      const filtered_elements = args.filter((a) => ["grow", "weaken", 'hack'].indexOf(a) > -1);
      
      assert(filtered_elements.length === 1)

      switch (filtered_elements[0]) {
        case "grow":
          exec_time = ns.formulas.hacking.growTime(server, ns.getPlayer());
          effect = ns.formulas.hacking.growPercent(server, threadOrOptions ?? 1, ns.getPlayer());
          break;

        case "weaken":
          exec_time = ns.formulas.hacking.weakenTime(server, ns.getPlayer());
          effect = ns.weakenAnalyze(threadOrOptions ?? 1, ns.getPlayer());
          break;

        case "hack":
          exec_time = ns.formulas.hacking.hackTime(server, ns.getPlayer());
          effect = ns.formulas.hacking.hackPercent(server, threadOrOptions ?? 1, ns.getPlayer());
          break;
      }

      end = Math.floor(exec_time / WINDOW_SIZE) 
      + (exec_time / WINDOW_SIZE - Math.floor(exec_time / WINDOW_SIZE) < 0.5) ? 0 : 1;

      this.activeProcesses.concat([current_time, end, filtered_elements[0], effect])

      return 0;
    }
  }
}

export class DateWrapper implements DateConstructor {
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