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

const commands = [ping, hello, serverinfo, userinfo, roll, poll, say, dm].map((cmd) =>
  cmd.data.toJSON()
);

const rest = new REST().setToken(config.token);

console.log(`🚀 Registering ${commands.length} slash commands to guild ${config.guildId}...`);

try {
  const data = await rest.put(
    Routes.applicationGuildCommands(config.clientId, config.guildId),
    { body: commands }
  ) as unknown[];

  console.log(`✅ Successfully registered ${data.length} application commands.`);
  for (const cmd of [ping, hello, serverinfo, userinfo, roll, poll, say, dm]) {
    console.log(`  /${cmd.data.name} — ${(cmd.data as { description: string }).description}`);
  }
} catch (err) {
  console.error("❌ Failed to register commands:", err);
  process.exit(1);
}
