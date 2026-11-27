import * as vscode from "vscode";
import { findSymbol, findSymbolFallback } from "../core/anchor";

type DocumentSymbol = vscode.DocumentSymbol | vscode.SymbolInformation;

/**
 * Symbol start via the language server, else the core regex fallback.
 * `serverReady` is false when the server returned no symbols, e.g. while it's still starting.
 */
export async function resolveSymbol(
	document: vscode.TextDocument,
	symbol: string,
): Promise<{ position: vscode.Position | undefined; serverReady: boolean }> {
	const symbols = await vscode.commands.executeCommand<
		DocumentSymbol[] | undefined
	>("vscode.executeDocumentSymbolProvider", document.uri);
	const serverReady = !!symbols?.length;
	const found = symbols && findSymbol(symbols, symbol);
	if (found) {
		const start =
			"selectionRange" in found
				? found.selectionRange.start
				: found.location.range.start;
		return { position: start, serverReady };
	}
	const offset = findSymbolFallback(document.getText(), symbol);
	return {
		position: offset === undefined ? undefined : document.positionAt(offset),
		serverReady,
	};
}
