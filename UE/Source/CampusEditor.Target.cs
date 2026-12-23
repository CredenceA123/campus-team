using UnrealBuildTool;
public class CampusEditorTarget : TargetRules {
    public CampusEditorTarget(TargetInfo target) : base(target) {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Campus");
    }
}
