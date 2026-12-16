/** @param {NS} ns */
export async function main(ns) {
  // call args [operation_type] [server_name]
  if (ns.args.length != 2) {
    throw new ErrorEvent("Wrong number of system args");
  }

  var result;
  switch (ns.args[0]) {
    case "hack":
      result = ns.hack(ns.args[1]);
      break;
    case "grow":
      result = ns.grow(ns.args[1]);
      break;
    case "weaken":
      result = ns.weaken(ns.args[1]);
      break;
    default:
      throw new ErrorEvent("Wrong type of action");
  }
}