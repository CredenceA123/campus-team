#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Character.h"
#include "GameFramework/HUD.h"
#include "CampusMode.generated.h"

UCLASS()
class ACampusMode : public AGameModeBase {
 GENERATED_BODY()
public:
 ACampusMode();
 virtual void BeginPlay() override;
 virtual void Tick(float Dt) override;
 bool Sandbox=false;
 int32 HitCount=0;
 FString Focus;
 void Switch(bool Active);
 void ResetScene();
 void BreakPart(class UStaticMeshComponent* Part,FVector Point,FVector Direction);
 void AddPart(FName Id,FName Kind,FVector Centre,FVector Dim,FColor Color,double Yaw,bool Interactive);
 UStaticMeshComponent* SpawnBox(FVector Centre,FVector Size,FColor Tint,FName Kind,double Yaw,bool Movable);
 UPROPERTY() TObjectPtr<class UPhysicsHandleComponent> Hand;
 UPROPERTY() TObjectPtr<UStaticMesh> Cube;
 UPROPERTY() TObjectPtr<UMaterialInterface> Surface;
 UPROPERTY() TObjectPtr<UMaterialInterface> Glazing;
 UPROPERTY() TMap<uint64,TObjectPtr<UMaterialInstanceDynamic>> Palette;
 TMap<FIntPoint,TArray<int>> Cells;
 TArray<int> LocalBlocks(FVector P,double Radius) const;
 TArray<FVector4> Footprints,MapRoads;
 TMap<class UInstancedStaticMeshComponent*,TArray<FTransform>> PendingInstances;
 bool LargeMap=false;
 TMap<uint64,class UInstancedStaticMeshComponent*> Groups;
 TArray<UStaticMeshComponent*> Broken;
 TArray<UPrimitiveComponent*> Loose;
 TArray<FVector> Speeds,Spins;
 TMap<UPrimitiveComponent*,FTransform> Furniture;
 FVector Start,LastWalk,LastPlay;
 float Age=0;
 int32 Quality=1;
 bool ImportingCampus=false;
 int32 CampusStop=0;
 bool Test=false, Shot=false;
 float GripDistance=180, GripYaw=0;
 UPROPERTY() TObjectPtr<AActor> Campus;
 UStaticMeshComponent* Probe=nullptr;
 TArray<UStaticMeshComponent*> Targets;
 void SetTier(int32 Index);
 void Launch(FVector Direction);
 void CheckImpact();
 void Verify();
 struct FBlock { UInstancedStaticMeshComponent* Batch; int32 Index; FTransform Pose; FName Kind; FColor Color; bool Gone; };
 TArray<FBlock> Blocks;
 struct FWallGrid {int Base,Across,Rows; bool AlongX; bool Flat=false;};
 TArray<FWallGrid> Walls,Surfaces;
 TMultiMap<int,UStaticMeshComponent*> Scars;
 TMap<int,class UProceduralMeshComponent*> Edges;
 TMap<int,int> Masks;
 void CutEdges(FVector Point);
 TSet<int> Rim;
 void CleanWalls(FVector Point,bool Cracks);
 void Scar(int Index,FVector P,FVector Dimensions,FQuat Rotation,bool Stone);
 int Islands=0;
 void Blast(FVector Point,FVector Normal);
 void Trim();
 void RemoveLoose(int Index);
 int Refracture(FVector Point,FVector Normal);
 UPROPERTY() TArray<TObjectPtr<UStaticMesh>> Slabs;
 UPROPERTY() TObjectPtr<UMaterialInterface> Concrete;
 struct FDrop {int Index; float Delay; int Generation; FVector Push;};
 TArray<FDrop> Queue;
 TMap<UPrimitiveComponent*,int> Falling;
 int Dropped=0,Chains=0;
 float MaxTilt=0;
 bool IsPlate(const FBlock& B) const;
 void Schedule(int Index,float Delay,int Generation,FVector Push);
 void AdvanceFracture(float Dt);
 void Detach(const FDrop& Drop);
 void Equip(FVector Eye,FRotator Look);
 TArray<UStaticMeshComponent*> Dust;
 float DustTime=-5,ImpactTime=-5;
 FVector ImpactPoint=FVector::ZeroVector;
 FVector DustPoint,DustNormal;
 UPROPERTY() TArray<TObjectPtr<UStaticMesh>> Rocks;
 UPROPERTY() TObjectPtr<UMaterialInterface> Smoke;
 class UPointLightComponent* Glow=nullptr;
 bool Cannon=true;
 struct FPulse {
  FVector From,To,Last;
  float Launched,Duration,Lift;
  TArray<UStaticMeshComponent*> Trail;
 };
 TArray<FPulse> Pulses;
 void Fire(FVector Eye,FVector Goal);
 void Fly(FVector Eye);
 int32 Variation=0;
 FRandomStream Shapes;
 void Vary(UStaticMeshComponent* Chip);
 float FireTime=-10;
 TArray<UStaticMeshComponent*> Barrel;
 class UPointLightComponent* Flash=nullptr;
 int32 Stage=0;
 FVector Initial;
 TMap<UPrimitiveComponent*,FTransform> InitialPoses;
 double ShotTime=0;

};
UCLASS()
class ACampusWalker : public ACharacter {
 GENERATED_BODY()
public:
 ACampusWalker();
 virtual void Tick(float Dt) override;
};
UCLASS()
class ACampusHUD : public AHUD {
 GENERATED_BODY()
public:
 virtual void DrawHUD() override;
};
