import { WINDOW_SIZE } from "./classes"
import { assert, assertDefined, isPowerOfTwo, roundTo } from "../qol";
import { ANSI } from "../colors";
import { global_manager } from "./global_wrappers";
import { CloudServer } from "./cloudServer"

export interface CloudWrapper extends Cloud {
    
}

export class CloudWrapper implements CloudWrapper {
    cloudServers: Array<CloudServer> = []
    disableLog: boolean = false
    constructor(ns: NS) {
        Object.assign(this, ns.cloud)

        this.deleteServer = (host: string) => {
            let result = this.cloudServers.find((a) => a.hostname === host) !== undefined
            this.cloudServers = this.cloudServers.filter((a) => a.hostname !== host)

            if(!this.disableLog) {
                ns.print(`cloud.deleteServer: Succesfully deleted ${host}`)
            }

            return result
        }

        // Ip not supported
        this.getServerNames = () => this.cloudServers.map((a) => a.hostname)

        this.getServerUpgradeCost = (host: string, ram: number) => {
            let server = this.cloudServers.find((a) => a.hostname === host)
            assertDefined(server)
            assert((isPowerOfTwo(ram)) && server.maxRam < ram, `${ram} smaller than ram on ${host} ${server.maxRam}`)

            // Formula correct by bitburner source code
            return this.getServerCost(ram) - this.getServerCost(server.maxRam)
        }

        this.purchaseServer = (hostname: string, ram: number) => {
            assert(Number.isInteger(ram) && isPowerOfTwo(ram), `cloud.purchaseServer: ram amount ${ram} incorrect`)
            assert(global_manager.current_money >= this.getServerCost(ram), `cloud.purchaseServer: not enough money to purchase ${ram} ram, cost ${this.getServerCost(ram)} money ${global_manager.current_money}`)
            assert(this.cloudServers.find((a) => a.hostname === hostname) === undefined, `cloud.purchaseServer: Cloud server with name ${hostname} ` + 
            `alread exists, cloud servers: ${this.cloudServers.map((a) => a.hostname)}`)
            global_manager.current_money -= this.getServerCost(ram)
            this.cloudServers.push(new CloudServer(hostname, ram))

            if(!this.disableLog) {
                ns.print(`cloud.purchaseServer: purchased ${hostname} with ${ram} ram`)
            }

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
            assert(global_manager.current_money >= this.getServerUpgradeCost(host, ram))
            global_manager.current_money -= this.getServerUpgradeCost(host, ram)
            server.maxRam = ram

            if(!this.disableLog) {
                ns.print(`cloud.upgradedServer: upgraded ${host} to ${ram} ram`)
            }

            return true
        }
    }
}