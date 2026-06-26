import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("say")
  .setDescription("Send a message to someone's DM")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addUserOption((o) =>
    o.setName("user").setDescription("Who to send the message to").setRequired(true)
  )
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const target = interaction.options.getUser("user", true);
  const message = interaction.options.getString("message", true);

  if (target.bot) {
    await interaction.reply({ content: "❌ Can't DM bots.", ephemeral: true });
    return;
  }

  if (target.id === interaction.client.user?.id) {
    await interaction.reply({ content: "❌ I can't DM myself!", ephemeral: true });
    return;
  }

  try {
    const dmChannel = await target.createDM();
    await dmChannel.send(message);
    await interaction.reply({ content: `✅ Sent to **${target.tag}**!`, ephemeral: true });
  } catch {
    await interaction.reply({
      content: `❌ Couldn't DM **${target.tag}** — they may have DMs disabled or blocked the bot.`,
      ephemeral: true,
    });
  }
}
