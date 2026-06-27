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
import * as spam from "./commands/spam.js";
import * as t from "./commands/t.js";
import * as translateMenu from "./commands/translate-menu.js";
import * as purge from "./commands/purge.js";

const rest = new REST().setToken(config.token);

const allCommands = [ping, hello, serverinfo, userinfo, roll, poll, say, dm, spam, t, translateMenu, purge];

// Register all commands globally with UserInstall support so they work
// in any server, any DM, and group chats — wherever the user is.
console.log(`\n🌐 Registering ${allCommands.length} global commands (UserInstall + GuildInstall)...`);
const globalData = await rest.put(
  Routes.applicationCommands(config.clientId),
  { body: allCommands.map((c) => c.data.toJSON()) }
) as unknown[];
console.log(`✅ ${globalData.length} global commands registered.\n`);

// Also register to the dev guild for instant availability during development.
console.log(`🏠 Registering ${allCommands.length} guild commands (instant dev updates)...`);
const guildData = await rest.put(
  Routes.applicationGuildCommands(config.clientId, config.guildId),
  { body: allCommands.map((c) => c.data.toJSON()) }
) as unknown[];
console.log(`✅ ${guildData.length} guild commands registered.\n`);

console.log("📋 Commands:");
for (const cmd of allCommands) {
  console.log(`  /${cmd.data.name} — ${(cmd.data as { description: string }).description}`);
}
console.log("\n⏱  Global commands propagate to all servers/DMs within ~1 hour.");
console.log("👤 To use in other servers/DMs: authorize the bot for your account at:");
console.log(`   https://discord.com/oauth2/authorize?client_id=${config.clientId}&integration_type=1&scope=applications.commands`);
