import {
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  Interaction,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Message,
} from "discord.js";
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
import * as tCmd from "./commands/t.js";
import * as translateMenu from "./commands/translate-menu.js";
import * as purge from "./commands/purge.js";
import { dmSpamMessages } from "./dm-spam-messages.js";
import { dmSayMessages } from "./dm-say-messages.js";

interface Command {
  data: { name: string; toJSON(): unknown };
  execute: (interaction: never) => Promise<void>;
}

const commands = new Collection<string, Command>();

for (const cmd of [ping, hello, serverinfo, userinfo, roll, poll, say, dm, spam, tCmd, translateMenu, purge]) {
  commands.set(cmd.data.name, cmd as Command);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
});

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Logged in as ${c.user.tag}`);
  console.log(`📋 Loaded ${commands.size} commands: ${[...commands.keys()].join(", ")}`);
});

client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  // ── Button: DM say (1 message per click) ─────────────────────────────────
  if (interaction.isButton() && interaction.customId === "dm_say_1") {
    const message = dmSayMessages.get(interaction.user.id);
    if (!message) {
      await interaction.reply({ content: "❌ Sesija istekla — pokušaj /say ponovo.", ephemeral: true });
      return;
    }
    await interaction.deferUpdate();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sayCh = interaction.channel as any;
    try {
      if (sayCh && typeof sayCh.send === "function") {
        await sayCh.send(message);
      } else {
        await interaction.followUp({ content: message, ephemeral: false });
      }
    } catch {
      await interaction.followUp({ content: message, ephemeral: false });
    }
    const btn = new ButtonBuilder()
      .setCustomId("dm_say_1")
      .setLabel("📨 Pošalji opet")
      .setStyle(ButtonStyle.Primary);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(btn);
    await interaction.editReply({ content: "📬 Klikni za slanje!", components: [row] });
    return;
  }

  // ── Button: DM spam (5 messages per click) ────────────────────────────────
  if (interaction.isButton() && interaction.customId === "dm_spam_5") {
    const message = dmSpamMessages.get(interaction.user.id);
    if (!message) {
      await interaction.reply({ content: "❌ Sesija istekla — pokušaj /spam start ponovo.", ephemeral: true });
      return;
    }

    // deferUpdate: acknowledge the click silently (no new message created)
    await interaction.deferUpdate();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const btnCh = interaction.channel as any;
    const canSend = btnCh && typeof btnCh.send === "function";

    for (let i = 0; i < 5; i++) {
      try {
        if (canSend) {
          // Standalone message — no reply appearance
          await btnCh.send(message);
        } else {
          await interaction.followUp({ content: message, ephemeral: false });
        }
      } catch {
        // rate limit or token issue — skip
      }
    }

    const btn = new ButtonBuilder()
      .setCustomId("dm_spam_5")
      .setLabel("📨 Pošalji još 5 poruka")
      .setStyle(ButtonStyle.Primary);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(btn);

    // Edit the original button message in-place (no new reply)
    await interaction.editReply({
      content: "📬 Klikni opet za sljedećih 5!",
      components: [row],
    });
    return;
  }

  // ── Slash + context menu commands ─────────────────────────────────────────
  if (!interaction.isChatInputCommand() && !interaction.isMessageContextMenuCommand()) return;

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

// ── Prefix command: ,t <text> [--to <lang>] ────────────────────────────────
client.on(Events.MessageCreate, async (message: Message) => {
  if (message.author.bot) return;
  const content = message.content.trim();
  // Trigger on ",t" alone or ",t text..."
  if (content !== ",t" && !content.startsWith(",t ")) return;

  const body = content.slice(2).trim(); // everything after ",t"

  // Parse optional --to <lang> at the end
  let to = "hr"; // default: Croatian
  let text = body;
  const toMatch = body.match(/\s--to\s+(\S+)$/i);
  if (toMatch) {
    to = toMatch[1].toLowerCase();
    text = body.slice(0, toMatch.index).trim();
  }

  // If no text provided, try to translate the replied-to message
  if (!text) {
    const ref = message.reference;
    if (!ref?.messageId) {
      await message.reply("❌ Nema teksta — ili napiši `,t tekst` ili replayaj na poruku pa napiši `,t`");
      return;
    }
    try {
      const original = await message.channel.messages.fetch(ref.messageId);
      text = original.content;
    } catch {
      await message.reply("❌ Nije se moglo dohvatiti originalna poruka.");
      return;
    }
    if (!text) {
      await message.reply("❌ Originalna poruka nema teksta.");
      return;
    }
  }

  try {
    const translated = await tCmd.translate(text, to);
    await message.reply(`🌍 ${translated}`);
  } catch {
    await message.reply("❌ Prijevod nije uspio.");
  }
});

client.login(config.token);
