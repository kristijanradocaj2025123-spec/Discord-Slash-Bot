import { Client, Collection, Events, GatewayIntentBits, Interaction } from "discord.js";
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

interface Command {
  data: { name: string; toJSON(): unknown };
  execute: (interaction: never) => Promise<void>;
}

const commands = new Collection<string, Command>();

for (const cmd of [ping, hello, serverinfo, userinfo, roll, poll, say, dm, spam]) {
  commands.set(cmd.data.name, cmd as Command);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Logged in as ${c.user.tag}`);
  console.log(`📋 Loaded ${commands.size} commands: ${[...commands.keys()].join(", ")}`);
});

client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = commands.get(interaction.commandName);
  if (!command) {
    console.warn(`Unknown command: ${interaction.commandName}`);
    await interaction.reply({ content: "Unknown command.", ephemeral: true });
    return;
  }

  try {
    await command.execute(interaction as never);
  } catch (err) {
    console.error(`Error executing /${interaction.commandName}:`, err);
    const msg = { content: "❌ An error occurred while executing this command.", ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(msg);
    } else {
      await interaction.reply(msg);
    }
  }
});

client.login(config.token);
