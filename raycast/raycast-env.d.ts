/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** Model - Haiku answers sooner and gets more wrong. */
  "model": "claude-sonnet-5-6" | "claude-haiku-5-5",
  /** Model Server - Address of the Anthropic-compatible server. Leave empty to read it from ~/.config/everything-box/endpoint. */
  "endpoint"?: string,
  /** Key File - File holding the model server's API key. */
  "keyFile": string
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `ask` command */
  export type Ask = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `ask` command */
  export type Ask = {
  /** Question */
  "question": string
}
}

