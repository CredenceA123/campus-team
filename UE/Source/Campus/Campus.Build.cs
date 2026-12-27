using UnrealBuildTool;
public class Campus : ModuleRules {
    public Campus(ReadOnlyTargetRules target) : base(target) {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new [] {"Core","CoreUObject","Engine","InputCore","Json","PhysicsCore","ProceduralMeshComponent"});
    }
}
