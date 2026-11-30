import * as assert from "node:assert";
import * as vscode from "vscode";
import { resolveSymbol } from "../../src/extension/resolve";

suite("resolveSymbol", () => {
	test("finds a numbered markdown heading, not an earlier mention", async () => {
		const document = await vscode.workspace.openTextDocument({
			language: "markdown",
			content: "# Steps\n\nVerify later.\n\n## 3. Verify\n\n### Child\n",
		});
		// No retry in resolveSymbol, so wait here for the markdown server to start.
		for (let i = 0; i < 50; i++) {
			const symbols = await vscode.commands.executeCommand<unknown[]>(
				"vscode.executeDocumentSymbolProvider",
				document.uri,
			);
			if (symbols?.length) break;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		const { position, serverReady } = await resolveSymbol(
			document,
			"3. Verify",
		);
		assert.ok(serverReady);
		assert.strictEqual(position?.line, 4);
	});
});
