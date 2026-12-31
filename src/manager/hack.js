/** @param {NS} ns */
export async function main(ns) {
  // call args [operation_type] [server_name]
  if (ns.args.length != 2) {
    throw new Error("Wrong number of system args");
  }

  switch (ns.args[0]) {
    case "hack":
      await ns.hack(ns.args[1]);
      break;
    case "grow":
      await ns.grow(ns.args[1]);
      break;
    case "weaken":
      await ns.weaken(ns.args[1]);
      break;
    default:
      throw new Error("Wrong type of action");
  }
}