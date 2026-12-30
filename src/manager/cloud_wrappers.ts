import { WINDOW_SIZE } from "./classes"
import { assert, assertDefined, isPowerOfTwo, roundTo } from "../qol";
import { ANSI } from "../colors";
import { max } from "lodash";
import { global } from "@/manager/global_wrappers";

class CloudServer implements Server {
    hostname: string;
    ramUsed: number;
    maxRam: number;
    ip: string = "0.0.0.0";
    sshPortOpen = true;
    ftpPortOpen = true;
    smtpPortOpen = true;
    httpPortOpen = true;
    sqlPortOpen = true;
    hasAdminRights = true;
    cpuCores = 1;
    isConnectedTo = false;
    organizationName = "";
    purchasedByPlayer: boolean = true;
    numOpenPortsRequired = 5;
    openPortCount = 5;

    constructor(hostname: string, maxRam: number) {
        assert(Number.isInteger(maxRam) && isPowerOfTwo(maxRam))
        this.hostname = hostname;
        this.maxRam = maxRam
        this.ramUsed = 0
    }

}

export interface CloudWrapper extends Cloud {
    
}

export class CloudWrapper implements CloudWrapper {
    cloudServers: Array<CloudServer> = []
    constructor(ns: NS) {
        Object.assign(this, ns.cloud)

        this.deleteServer = (host: string) => {
            let result = this.cloudServers.find((a) => a.hostname === host) !== undefined
            this.cloudServers = this.cloudServers.filter((a) => a.hostname !== host)
            return result
        }

        // Ip not supported
        this.getServerNames = () => this.cloudServers.map((a) => a.hostname)

        this.getServerUpgradeCost = (host: string, ram: number) => {
            let server = this.cloudServers.find((a) => a.hostname === host)
            assertDefined(server)
            assert((isPowerOfTwo(ram)) && server.maxRam <= ram, `${ram} smaller than ram on ${host} ${server.maxRam}`)

            // Formula correct by bitburner source code
            return this.getServerCost(ram) - this.getServerCost(server.maxRam)
        }

        this.purchaseServer = (hostname: string, ram: number) => {
            assert(Number.isInteger(ram) && isPowerOfTwo(ram))
            assert(global.current_money >= this.getServerCost(ram))
            assert(this.cloudServers.find((a) => a.hostname === hostname) === undefined)
            global.current_money -= this.getServerCost(ram)
            this.cloudServers.push(new CloudServer(hostname, ram))
            return hostname
        }

        this.renameServer = (hostname, newName) => {
            let res = this.cloudServers.find((a) => a.hostname === hostname)
            if (res === undefined) {
                return false
            }
            res.hostname = newName
            return true
        }

        this.upgradeServer = (host: string, ram: number) => {
            let server = this.cloudServers.find((a) => a.hostname === host);
            assertDefined(server)
            assert(Number.isInteger(ram) && isPowerOfTwo(ram))
            assert(global.current_money >= this.getServerUpgradeCost(host, ram))
            global.current_money -= this.getServerUpgradeCost(host, ram)
            server.maxRam = ram
            return true
        }
    }
}