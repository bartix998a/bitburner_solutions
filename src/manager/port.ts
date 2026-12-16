let MAX_PORT_NO = 60;

export function assign_port() :number {
  MAX_PORT_NO++;
  return MAX_PORT_NO + 1;
}