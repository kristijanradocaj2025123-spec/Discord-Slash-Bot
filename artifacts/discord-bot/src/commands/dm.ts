import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("dm")
  .setDescription("Send a direct message to a user")
  .addUserOption((o) =>
    o.setName("user").setDescription("The user to DM").setRequired(true)
  )
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

export async function execute(interaction: ChatInputCommandInteraction) {
  const target = interaction.options.getUser("user", true);
  const message = interaction.options.getString("message", true);

  if (target.bot) {
    await interaction.reply({ content: "❌ You can't DM other bots.", ephemeral: true });
    return;
  }

  if (target.id === interaction.client.user?.id) {
    await interaction.reply({ content: "❌ I can't DM myself!", ephemeral: true });
    return;
  }

  try {
    const dm = await target.createDM();
    await dm.send(`📨 **Message from ${interaction.user.tag} in ${interaction.guild?.name ?? "a server"}:**\n\n${message}`);
    await interaction.reply({
      content: `✅ DM sent to **${target.tag}**!`,
      ephemeral: true,
    });
  } catch {
    await interaction.reply({
      content: `❌ Couldn't DM **${target.tag}** — they may have DMs disabled or have blocked the bot.`,
      ephemeral: true,
    });
  }
}
