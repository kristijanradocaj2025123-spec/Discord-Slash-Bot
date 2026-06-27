import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} from "discord.js";
import { dmSayMessages } from "../dm-say-messages.js";

export const data = new SlashCommandBuilder()
  .setName("say")
  .setDescription("Send a message in the current channel or DM")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const message = interaction.options.getString("message", true);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ch = interaction.channel as any;
  const canChannelSend = ch && typeof ch.send === "function";

  if (canChannelSend) {
    // Guild channel / bot-DM: standalone message, no interaction reply appearance
    await ch.send(message);
    await interaction.reply({ content: "✅", ephemeral: true });
  } else {
    // User-to-user DM: show a button — each click sends 1 message
    dmSayMessages.set(interaction.user.id, message);
    const btn = new ButtonBuilder()
      .setCustomId("dm_say_1")
      .setLabel("📨 Pošalji poruku")
      .setStyle(ButtonStyle.Primary);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(btn);
    await interaction.reply({
      content: "📬 Klikni za slanje!",
      components: [row],
      ephemeral: true,
    });
  }
}
