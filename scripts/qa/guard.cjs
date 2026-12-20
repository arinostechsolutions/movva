const { Socket, Server } = require("node:net");
const { syncBuiltinESMExports } = require("node:module");
if (
  process.env.NODE_ENV !== "test" ||
  process.env.DATABASE_URL ||
  process.env.PGHOST
)
  throw Error("Ambiente de teste inválido");
function deny() {
  throw Error("Rede desativada no QA");
}
Socket.prototype.connect = Server.prototype.listen = deny;
require("node:dgram").createSocket = deny;
globalThis.fetch = deny;
syncBuiltinESMExports();
Object.defineProperty(globalThis, "movvaOffline", { value: true });
