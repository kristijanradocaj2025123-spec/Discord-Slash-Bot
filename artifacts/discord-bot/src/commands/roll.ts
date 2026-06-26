import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("roll")
  .setDescription("Roll dice using standard dice notation (e.g. 2d6, 1d20)")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addStringOption((option) =>
    option.setName("dice").setDescription("Dice notation like 1d6, 2d10 (default: 1d6)").setRequired(false)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const notation = interaction.options.getString("dice") ?? "1d6";
  const match = notation.trim().toLowerCase().match(/^(\d+)d(\d+)$/);

  if (!match) {
    await interaction.reply({ content: "❌ Invalid dice notation. Use something like `1d6`, `2d10`, or `3d20`.", ephemeral: true });
    return;
  }

  const count = parseInt(match[1], 10);
  const sides = parseInt(match[2], 10);

  if (count < 1 || count > 20) {
    await interaction.reply({ content: "❌ Number of dice must be between 1 and 20.", ephemeral: true });
    return;
  }
  if (sides < 2 || sides > 100) {
    await interaction.reply({ content: "❌ Dice sides must be between 2 and 100.", ephemeral: true });
    return;
  }

  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(Math.floor(Math.random() * sides) + 1);
  }
  const total = rolls.reduce((a, b) => a + b, 0);

  const rollStr = rolls.length > 1 ? ` (${rolls.join(", ")})` : "";
  await interaction.reply(`🎲 **${interaction.user.username}** rolled **${notation}** → **${total}**${rollStr}`);
}
