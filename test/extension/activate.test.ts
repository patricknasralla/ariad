import * as assert from "node:assert";
import * as vscode from "vscode";

suite("activation", () => {
	test("activates and registers the walkthrough view", async () => {
		const extension = vscode.extensions.getExtension("patrick-nasralla.ariad");
		assert.ok(extension);
		await extension.activate();
		await vscode.commands.executeCommand("ariad.walkthrough.focus");
	});
});
