export type RawBackupInput = { originalKey: string; raw: string; reason: string };

export type LegacyImportPlan = {
	rawStates: Map<string, string>;
	rawSyncs: Map<string, string>;
	extraBackups: RawBackupInput[];
	activeUserId: string | null;
	tokenOwnerToSet: string | null;
	consumedKeys: string[];
};
