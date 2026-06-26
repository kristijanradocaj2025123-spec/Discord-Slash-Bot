export const config = {
  token: process.env.DISCORD_TOKEN ?? (() => { throw new Error("DISCORD_TOKEN is required"); })(),
  clientId: process.env.DISCORD_CLIENT_ID ?? (() => { throw new Error("DISCORD_CLIENT_ID is required"); })(),
  guildId: process.env.DISCORD_GUILD_ID ?? (() => { throw new Error("DISCORD_GUILD_ID is required"); })(),
};
