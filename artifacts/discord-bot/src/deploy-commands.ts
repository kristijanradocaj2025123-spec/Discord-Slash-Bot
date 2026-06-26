import { REST, Routes } from "discord.js";
import { config } from "./config.js";
import * as ping from "./commands/ping.js";
import * as hello from "./commands/hello.js";
import * as serverinfo from "./commands/serverinfo.js";
import * as userinfo from "./commands/userinfo.js";
import * as roll from "./commands/roll.js";
import * as poll from "./commands/poll.js";
import * as say from "./commands/say.js";
import * as dm from "./commands/dm.js";

const rest = new REST().setToken(config.token);

const allCommands = [ping, hello, serverinfo, userinfo, roll, poll, say, dm];
const globalCommands = [say, dm];

// --- Guild commands (instant, all commands) ---
console.log(`\n🏠 Registering ${allCommands.length} guild commands (instant)...`);
const guildData = await rest.put(
  Routes.applicationGuildCommands(config.clientId, config.guildId),
  { body: allCommands.map((c) => c.data.toJSON()) }
) as unknown[];
console.log(`✅ ${guildData.length} guild commands registered.`);

// --- Global commands (DM-enabled, propagates within ~1 hour) ---
console.log(`\n🌐 Registering ${globalCommands.length} global commands for DM access...`);
const globalData = await rest.put(
  Routes.applicationCommands(config.clientId),
  { body: globalCommands.map((c) => c.data.toJSON()) }
) as unknown[];
console.log(`✅ ${globalData.length} global commands registered (active in DMs within ~1 hour).`);

console.log("\n📋 Command list:");
for (const cmd of allCommands) {
  const isGlobal = globalCommands.includes(cmd as typeof say);
  const tag = isGlobal ? "guild + global" : "guild only";
  console.log(`  /${cmd.data.name} [${tag}] — ${(cmd.data as { description: string }).description}`);
}
