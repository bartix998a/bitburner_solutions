/** @param {NS} ns */
function spread(ns, target, script, to_make) {
  // could be done more efficently, I don't care
  if (ns.fileExists("BruteSSH.exe", "home")) {
    ns.brutessh(target);
  }

  if (ns.fileExists("FTPCrack.exe", "home")) {
    ns.ftpcrack(target);
  }

  if (ns.fileExists("relaySMTP.exe", "home")) {
    ns.relaysmtp(target);
  }

  if (ns.fileExists("HTTPworm.exe", "home")) {
    ns.httpworm(target);
  }

  if (ns.fileExists("SQLInject.exe", "home")) {
    ns.sqlinject(target);
  }

  // Get root access to target server
  if (!ns.nuke(target)) {
    return 0;
  }

  ns.scp(script, target, "home");

  var instances = Math.floor((ns.getServerMaxRam(target) - ns.getServerUsedRam(target)) / ns.getScriptRam(script, target));

  if (instances > 0) {
    ns.exec(script,
      target,
      Math.min(instances, to_make),
      ...ns.args.slice(2))
  }

  return Math.min(instances, to_make);
}

/** @param {NS} ns */
function spread_help(ns, node, script, to_make, visited) {
  var hosts = ns.scan(node);
  visited.add(node);
  for (let i = 0; i < hosts.length && to_make > 0; i++) {
    if (!visited.has(hosts[i])) {
      var added = spread(ns, hosts[i], script, to_make);
      to_make = to_make - added;
      if (to_make > 0) {
        to_make = spread_help(ns, hosts[i], script, to_make, visited);
      }
    }
  }
  return to_make;
}

/** @param {NS} ns */
export async function main(ns) {

  // Defines the "target server", which is the server
  var instances = "";
  if (ns.args.length >= 1 && ns.args[0] == 'inf') {
    instances = Number.MAX_SAFE_INTEGER - 1;
  } else if (ns.args.length >= 1 && ns.args[0] != 'inf') {
    instances = ns.args[0];
    instances = Number.parseInt(instances);
    if (instances == NaN) {
      throw new RangeError("incorrect Input");
    }
  } else {
    throw new RangeError("Not enough args");
  }

  var script;
  if (ns.args.length >= 2) {
    script = ns.args[1];
  } else {
    return 1;
  }
  spread(ns, "home", script, Math.floor(ns.getServerMaxRam("home") / 3));
  spread_help(ns, "home", script, instances, new Set(['home']));
}
