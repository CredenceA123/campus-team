#include "CampusMode.h"
#include "ProceduralMeshComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/Canvas.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "PhysicsEngine/PhysicsHandleComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Serialization/JsonSerializer.h"
#include "Misc/FileHelper.h"
#include "UnrealClient.h"
#include "Scalability.h"

ACampusMode::ACampusMode(){
 DefaultPawnClass=ACampusWalker::StaticClass();
 HUDClass=ACampusHUD::StaticClass();
 PrimaryActorTick.bCanEverTick=true;
 Hand=CreateDefaultSubobject<UPhysicsHandleComponent>(TEXT("Grip"));
}

UStaticMeshComponent* ACampusMode::SpawnBox(FVector Centre,FVector Size,FColor Tint,FName Kind,double Yaw,bool Movable){
 const bool Glass=Kind=="glass", Metal=Kind=="metal", Tile=Kind=="stone";
 const uint64 Key=uint64(Tint.ToPackedARGB()) | (uint64(Glass?1:Metal?2:Tile?3:Kind=="crown"?4:Kind=="paving"?5:0)<<32);
 const FTransform Pose(FRotator(0,Yaw,0),Centre,Size/100.);
 if(!Movable){
  if(auto* Batch=Groups.FindRef(Key)){ Blocks.Add(FBlock{Batch,PendingInstances.FindOrAdd(Batch).Add(Pose),Pose,Kind,Tint,false}); return Batch; }
 }
 auto* Mat=Palette.FindRef(Key).Get();
 if(!Mat){
  Mat=UMaterialInstanceDynamic::Create(Glass?Glazing.Get():Surface.Get(),Campus);
  if(Mat){
   const auto Color=FLinearColor::FromSRGBColor(Tint);
   Mat->SetVectorParameterValue("Tint",Color);
   Mat->SetScalarParameterValue("Rough",Glass?.14f:Metal?.39f:Tile?.81f:.89f);
   Mat->SetScalarParameterValue("Metal",Glass?.18f:Metal?.52f:0.f);
   Mat->SetScalarParameterValue("Tile",Tile?1.f:Kind=="paving"?(Tint.R<110&&Tint.G<110?2.f:Tint.R>170?1.f:0.f):0.f);
   Palette.Add(Key,Mat);
  }
 }
 UStaticMeshComponent* Box=nullptr;
 if(Movable){
  Box=NewObject<UStaticMeshComponent>(Campus);
  Box->SetWorldTransform(Pose);
 }else{
  auto* Batch=NewObject<UInstancedStaticMeshComponent>(Campus);
  Groups.Add(Key,Batch);
  Box=Batch;
 }
 Box->SetMobility(Movable?EComponentMobility::Movable:EComponentMobility::Static);
 if(Movable)Box->bDisallowNanite=true;
 Box->SetStaticMesh(Kind=="crown"?LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Sphere.Sphere")):Cube.Get());
 Box->SetMaterial(0,Mat);
 Box->SetCollisionProfileName(Movable?TEXT("BlockAllDynamic"):TEXT("BlockAll"));
 Box->SetGenerateOverlapEvents(false);
 if(Kind=="paving"||Kind=="crown")Box->SetCollisionEnabled(ECollisionEnabled::NoCollision);
 Box->SetCastShadow(!Glass&&Kind!="paving");
 if(!Movable&&ImportingCampus){
  auto* Batch=CastChecked<UInstancedStaticMeshComponent>(Box);
  Batch->SetCullDistances(0,Kind=="crown"?16500:Kind=="metal"?9500:0);
 }
 if(Movable)Box->RegisterComponent();
 else Blocks.Add(FBlock{Groups[Key],PendingInstances.FindOrAdd(Groups[Key]).Add(Pose),Pose,Kind,Tint,false});
 return Box;
}

void ACampusMode::AddPart(FName Id,FName Kind,FVector Centre,FVector Dim,FColor Color,double Yaw,bool Interactive){
 if(!Interactive){
  // Panelize in local space so that rotated window bands keep their original alignment.
  const FQuat Orient=FRotator(0,Yaw,0).Quaternion();
  auto Panel=[&](FVector Offset,FVector Size){
   const bool WallPanel=Kind=="stone"&&Size.Z>38&&FMath::Min(Size.X,Size.Y)<=220;
   const double Span=WallPanel?(ImportingCampus?155.:55.):Kind=="metal"?(ImportingCampus?210.:48.):Kind=="glass"?(ImportingCampus?160.:76.):(Kind=="stone"&&Size.Z>=14&&Size.Z<=36&&Size.X>240&&Size.Y>240)?410.:155.;
   const int NX=FMath::CeilToInt(Size.X/Span),NY=FMath::CeilToInt(Size.Y/Span),NZ=FMath::CeilToInt(Size.Z/(WallPanel?(ImportingCampus?135.:46.):140.));
   const FVector Step(Size.X/NX,Size.Y/NY,Size.Z/NZ);
   if(!WallPanel){
    // Thin horizontal surfaces use XY, vertical strips use XZ or YZ.
    const bool Flat=NZ==1&&Size.Z<=FMath::Max(Size.X,Size.Y);
    if(Flat)Surfaces.Add({Blocks.Num(),NX,NY,true,true});
    else if(NX==1||NY==1)Surfaces.Add({Blocks.Num(),FMath::Max(NX,NY),NZ,NX>=NY,false});
   }
   if(WallPanel){
    for(int layer=0;layer<FMath::Min(NX,NY);layer++){
     // Each wall skin uses contiguous columns with height as the fast axis.
     Walls.Add(FWallGrid{Blocks.Num()+layer*FMath::Max(NX,NY)*NZ,FMath::Max(NX,NY),NZ,NX>=NY});
    }
   }
   for(int i=0;i<NX;i++)for(int j=0;j<NY;j++)for(int k=0;k<NZ;k++){
    const int Seq=i*NY+j;
    const bool Reorder=WallPanel&&NX>=NY;
    const FVector Local=Offset-Size*.5+Step*FVector((Reorder?Seq%NX:i)+.5,(Reorder?Seq/NX:j)+.5,k+.5);
    SpawnBox(Centre+Orient.RotateVector(Local),Step,Color,Kind,Yaw,false);
   }
  };
  if(Dim.GetMin()>220){
   for(double Side:{-1.,1.}){
    Panel({Side*(Dim.X*.5-10),0,0},{20,Dim.Y,Dim.Z});
    Panel({0,Side*(Dim.Y*.5-10),0},{Dim.X-40,20,Dim.Z});
   }
   int Floors=FMath::Max(1,FMath::RoundToInt(Dim.Z/385.));
   for(int L=1;L<=Floors;L++)
    Panel({0,0,Dim.Z*(double(L)/Floors-.5)-10},{Dim.X-40,Dim.Y-40,20});
  }else Panel(FVector::ZeroVector,Dim);
  return;
 }
 auto* Box=SpawnBox(Centre,Dim,Color,Kind,Yaw,Interactive);
 if(!Interactive)return;
 Box->ComponentTags={Kind,Id};
 if(Kind=="wood"){
  Furniture.Add(Box,Box->GetComponentTransform());
 }else{
  Targets.Add(Box);
  if(Id=="south/F2/C0R0")Probe=Box;
 }
}

void ACampusMode::SetTier(int32 Index){
 Quality=FMath::Clamp(Index,0,2);
 Scalability::FQualityLevels Levels;
 Levels.SetFromSingleQualityLevel(Quality+1);
 if(Quality<2){
  Levels.GlobalIlluminationQuality=1;
  Levels.ReflectionQuality=1;
  Levels.ShadowQuality=Quality+1;
  Levels.ResolutionQuality=Quality?85.f:70.f;
 }
 Scalability::SetQualityLevels(Levels);
}

void ACampusMode::BeginPlay(){
 Super::BeginPlay();
 Test=FParse::Param(FCommandLine::Get(),TEXT("CampusTest"));
 Shot=FParse::Param(FCommandLine::Get(),TEXT("CampusShot"));
 SetTier(1);
 Campus=GetWorld()->SpawnActor<AActor>();
 Cube=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube"));
 Surface=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/M_Campus.M_Campus"));
 Glazing=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/M_Glass.M_Glass"));
 Concrete=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/M_Fracture.M_Fracture"));
 for(int i=0;i<3;i++){
  auto* Mesh=LoadObject<UStaticMesh>(nullptr,*FString::Printf(TEXT("/Game/Rubble/Slab%d.Slab%d"),i,i));
  Slabs.Add(Mesh?Mesh:Cube.Get());
 }
 Variation=(Test||Shot)?0:FMath::Rand();
 Shapes.Initialize(Variation^9127);
 Smoke=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/M_Dust.M_Dust"));
 for(int i=0;i<6;i++){
  auto* Rock=LoadObject<UStaticMesh>(nullptr,*FString::Printf(TEXT("/Game/Rubble/Chunk%d.Chunk%d"),i,i));
  Rocks.Add(Rock?Rock:Cube.Get());
 }
 FString Json;
 TSharedPtr<FJsonObject> Doc;
 if(!Concrete||!Smoke||!Cube||!Surface||!Glazing||!FFileHelper::LoadFileToString(Json,*(FPaths::ProjectContentDir()/TEXT("Data/Jiezi.json"))) ||
    !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json),Doc)||!Doc||Doc->GetIntegerField(TEXT("schema"))!=1){
  UE_LOG(LogTemp,Error,TEXT("JIEZI missing assets or invalid component manifest"));
  FPlatformMisc::RequestExitWithStatus(false,2);
  return;
 }
 for(auto& V:Doc->GetArrayField(TEXT("parts"))){
  auto Part=V->AsObject();
  const auto& P=Part->GetArrayField(TEXT("p"));
  const auto& S=Part->GetArrayField(TEXT("s"));
  const double X=P[0]->AsNumber(),Y=P[1]->AsNumber(),Z=P[2]->AsNumber();
  const FVector Pos=FVector(-(Z+43),X+30,Y)*100.;
  const FVector Dim=FVector(S[2]->AsNumber(),S[0]->AsNumber(),S[1]->AsNumber())*100.;
  const FString Id=Part->GetStringField(TEXT("id"));
  const FName Kind(*Part->GetStringField(TEXT("kind")));
  // Replace the two solid entrance masses and the closed double doors with a playable interior.
  if(X==-30 && Dim.Y==1300 && Dim.X>1500)continue;
  if(X>-34.7&&X<-29.45&&Z>-36.62&&Z<-36.28&&Y<3.6)continue;
  const bool Pane=Id.StartsWith(TEXT("south/"))&&Kind=="glass";
  const uint32 C=uint32(Part->GetNumberField(TEXT("c")));
  AddPart(*Id,Kind,Pos,Dim,FColor(C>>16,C>>8,C,255),-FMath::RadiansToDegrees(Part->GetNumberField(TEXT("yaw"))),Pane);
 }
 const FColor Wall(192,192,182),Al(86,103,112),Blue(70,155,184);
 auto Solid=[&](FVector At,FVector Size,FColor Tint,FName Kind="stone"){AddPart(NAME_None,Kind,At,Size,Tint,0,false);};
 // Read the vertical name in narrow gold relief strips on the south wall.
 FString SignJson;
 TArray<TSharedPtr<FJsonValue>> Rows;
 if(FFileHelper::LoadFileToString(SignJson,*(FPaths::ProjectContentDir()/TEXT("Data/Sign.json"))) &&
    FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(SignJson),Rows)){
  for(auto& Row:Rows){
   const auto& Run=Row->AsArray();
   double A=Run[1]->AsNumber(), B=Run[2]->AsNumber();
   Solid({-1185,439+(A+B-112)*.84,1440+(168-Run[0]->AsNumber())*2.35},
         {11,(B-A)*1.68,2.35},FColor(255,203,85),"metal");
  }
 }
 // The web exporter stores final local transforms before the site display scale.
 FString District;
 TSharedPtr<FJsonObject> MapData;
 if(!FFileHelper::LoadFileToString(District,*(FPaths::ProjectContentDir()/TEXT("Data/Campus.json")))||
    !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(District),MapData)||!MapData){
  UE_LOG(LogTemp,Error,TEXT("Missing campus manifest"));
  FPlatformMisc::RequestExitWithStatus(false,2);return;
 }
 const auto& Zones=MapData->GetArrayField(TEXT("zones"));
 ImportingCampus=true;
 for(const auto& Entry:MapData->GetArrayField(TEXT("rows"))){
  const auto& A=Entry->AsArray();
  if(A.Num()!=10)continue;
  auto N=[&](int i){return A[i]->AsNumber();};
  const uint32 C=uint32(N(8));
  const FVector Pos(-(N(3)+43)*100,(N(1)+30)*100,N(2)*100);
  const FString Zone=Zones[int(N(0))]->AsString();
  if(N(9)==3){
   if(C==0x57595d)MapRoads.Add(FVector4(Pos.X,Pos.Y,N(6)*100,N(4)*100));
   // Keep the web layers ordered without creating thousands of physics bodies.
   SpawnBox({Pos.X,Pos.Y,Pos.Z*1.25-.6},{N(6)*100,N(4)*100,.8},FColor(C>>16,C>>8,C,255),"paving",-FMath::RadiansToDegrees(N(7)),false);
   Blocks.Pop();
   continue;
  }
  if(N(4)>5&&N(6)>5&&N(5)>4){
   const double S=FMath::Abs(FMath::Sin(N(7))),Co=FMath::Abs(FMath::Cos(N(7)));
   Footprints.Add(FVector4(Pos.X,Pos.Y,(N(6)*Co+N(4)*S)*100,(N(4)*Co+N(6)*S)*100));
  }
  if(Zone.Contains(TEXT("林荫与银杏"))||Zone.Contains(TEXT("坡地树木"))||Zone.Contains(TEXT("森林"))){
   const double Height=N(5)*100;
   // Separate the white trunk base from the canopy. Vary the silhouette
   // without creating per-leaf collision bodies or unique draw calls.
   if(Height>150){
    FRandomStream Leaves(int(Pos.X*17+Pos.Y*29));
    const bool Gold=N(8)>6000000;
    for(int L=0;L<6;L++){
     const double Azimuth=L*2.4+Leaves.FRandRange(-.32,.32);
     const double Rad=L==0?0.:Leaves.FRandRange(.105,.218);
     const double Width=L==0?.55:Leaves.FRandRange(.26,.44);
     const FVector Off(Rad*FMath::Cos(Azimuth),Rad*FMath::Sin(Azimuth),L==0?.65:Leaves.FRandRange(.36,.77));
     const FColor Leaf=Gold?(L%2?FColor(159,145,53):FColor(180,156,65)):(L%2?FColor(59,92,47):FColor(84,117,53));
     SpawnBox(Pos+Off*Height,FVector(Width,Width*.91,Width*1.23)*Height,Leaf,"crown",Azimuth*57.,false);
    }
   }
  }
  AddPart(NAME_None,N(9)==1?"glass":N(9)==2?"metal":"stone",Pos,
    FVector(N(6),N(4),N(5))*100,FColor(C>>16,C>>8,C,255),-FMath::RadiansToDegrees(N(7)),false);
 }
 ImportingCampus=false;
 UE_LOG(LogTemp,Display,TEXT("CAMPUS loaded %d exterior records"),MapData->GetArrayField(TEXT("rows")).Num());
 SpawnBox({14200,1000,-26},{65000,65000,50},FColor(136,155,104),"stone",0,false);
 Blocks.Pop();
 Solid({130,0,24},{1530,1290,50},FColor(166,159,146));
 Solid({885,0,965},{18,1300,1930},Wall);
 for(int Sign:{-1,1}){
  Solid({130,Sign*640.,960},{1500,18,1920},Wall);
  Solid({-887,Sign*640.,1155},{535,18,1520},Wall);
 }
 for(int i=0;i<=4;i++){
  Solid({-125,0,395+i*382.},{2010,1280,26},Wall);
 }
 Solid({-644,-558,212},{20,165,326},Wall);
 Solid({-644,342,212},{20,595,326},Wall);
 Solid({-644,-210,360},{20,510,46},Wall);
 for(double Y:{-475.,45.})Solid({-654,Y,195},{25,10,292},Al,"metal");
 Solid({-654,-215,339},{25,530,10},Al,"metal");
 // Foyer glazing on the right and a walk-through opening on the left.
 for(int i=0;i<6;i++){
  double Y=-66+i*126.;
  AddPart(*FString::Printf(TEXT("hall/%d"),i),"glass",{-287,Y,194},{4,121,278},Blue,0,true);
  Solid({-287,Y-63,194},{9,5,290},Al,"metal");
 }
 Solid({-287,250,357},{16,765,48},Wall);
 Solid({-287,250,53},{14,765,8},Al,"metal");
 for(int j=0;j<5;j++)for(int i=0;i<9;i++)
  AddPart(*FString::Printf(TEXT("tile/%d/%d"),i,j),"stone",{500,-356+i*89.,79+j*60.},{18,88.7,59.7},Wall,0,true);
 Solid({867,0,200},{12,640,146},FColor(30,66,62),"paint");
 Solid({852,0,126},{32,660,6},Al,"metal");
 for(int i=0;i<3;i++)for(int j=0;j<3;j++){
  const double X=-106+i*187.,Y=-332+j*326.;
  Solid({X,Y,122},{64,148,6},FColor(184,134,83),"paint");
  for(int Side:{-1,1})Solid({X,Y+Side*60.,84},{46,6,70},Al,"metal");
  AddPart(*FString::Printf(TEXT("prop/%d/%d"),i,j),"wood",{X,Y,142},{30,38,32},FColor(173,101+j*20,52),0,true);
  Solid({X-68,Y,91},{40,46,6},Al,"metal");
  Solid({X-86,Y,111},{5,46,42},Al,"metal");
  Solid({X-68,Y,68},{34,35,38},FColor(111,108,95),"paint");
 }
 auto* Sky=NewObject<USkyAtmosphereComponent>(Campus);
 Sky->RegisterComponent();
 auto* Sun=NewObject<UDirectionalLightComponent>(Campus);
 Sun->SetMobility(EComponentMobility::Movable);
 Sun->SetWorldRotation(FRotator(-35,32,0));
 Sun->SetAtmosphereSunLight(true);
 Sun->SetIntensity(5.f);
 Sun->SetLightColor(FLinearColor(1,.91f,.8f));
 Sun->RegisterComponent();
 auto* Fill=NewObject<USkyLightComponent>(Campus);
 Fill->SetMobility(EComponentMobility::Movable);
 Fill->SetIntensity(2.2f);
 Fill->RegisterComponent();
 Fill->RecaptureSky();
 for(double X:{-1030.,-468.,0.,403.})for(double Y:{-290.,290.}){
  Solid({X,Y,373},{36,168,5},FColor(245,240,219),"paint");
  auto* Lamp=NewObject<UPointLightComponent>(Campus);
  Lamp->SetMobility(EComponentMobility::Movable);
  Lamp->SetWorldLocation({X,Y,335});
  Lamp->SetIntensity(5300.f);
  Lamp->SetAttenuationRadius(630);
  Lamp->SetCastShadows(false);
  Lamp->RegisterComponent();
 }
 // Register each batch once after filling its instance buffer, preserving damage IDs.
 for(auto& Pair:PendingInstances){
  Pair.Key->AddInstances(Pair.Value,false,false,false);
  Pair.Key->RegisterComponent();
 }
 PendingInstances.Empty();
 Footprints.Add(FVector4(0,-3450,1500,8400));
 Footprints.Add(FVector4(16200,3000,4700,4700));
 // Block indices stay stable when damaged instances are hidden.
 for(int i=0;i<Blocks.Num();++i){
  const FVector P=Blocks[i].Pose.GetLocation();
  Cells.FindOrAdd(FIntPoint(FMath::FloorToInt(P.X/1200),FMath::FloorToInt(P.Y/1200))).Add(i);
 }
 Start=LastWalk=LastPlay=FVector(-2680,420,108);
 UE_LOG(LogTemp,Display,TEXT("JIEZI READY targets=%d props=%d groups=%d"),Targets.Num(),Furniture.Num(),Groups.Num());
}

TArray<int> ACampusMode::LocalBlocks(FVector P,double Radius) const{
 TArray<int> Result;
 for(int x=FMath::FloorToInt((P.X-Radius)/1200);x<=FMath::FloorToInt((P.X+Radius)/1200);++x)
  for(int y=FMath::FloorToInt((P.Y-Radius)/1200);y<=FMath::FloorToInt((P.Y+Radius)/1200);++y)
   if(const auto* List=Cells.Find(FIntPoint(x,y)))Result.Append(*List);
 Result.Sort();
 return Result;
}

static void Reveal(UPrimitiveComponent* Part,bool On){
 Part->SetVisibility(On);
 Part->SetCollisionEnabled(On?ECollisionEnabled::QueryAndPhysics:ECollisionEnabled::NoCollision);
}

void ACampusMode::Switch(bool Active){
 if(Sandbox==Active)return;
 Hand->ReleaseComponent();
 auto* PC=GetWorld()->GetFirstPlayerController();
 APawn* Pawn=PC?PC->GetPawn():nullptr;
 if(Pawn){
  (Active?LastWalk:LastPlay)=Pawn->GetActorLocation();
  if(Active && HitCount==0 && Loose.IsEmpty())LastPlay=LastWalk;
  Pawn->SetActorLocation(Active?LastPlay:LastWalk,false,nullptr,ETeleportType::TeleportPhysics);
 }
 for(auto& Pulse:Pulses)for(auto* Sprite:Pulse.Trail)Sprite->DestroyComponent();
 Pulses.Reset();
 Sandbox=Active;
 for(auto& Mark:Scars)Mark.Value->SetVisibility(Active);
 for(auto* Tube:Barrel)Tube->SetVisibility(false);
 if(Flash)Flash->SetIntensity(0);
 if(Glow)Glow->SetIntensity(0);
 for(auto* Puff:Dust)Puff->SetVisibility(false);
 DustTime=ImpactTime=-5;
 for(auto& Pair:Edges){
  Pair.Value->SetVisibility(Active);
  Pair.Value->SetCollisionEnabled(Active?ECollisionEnabled::QueryAndPhysics:ECollisionEnabled::NoCollision);
 }
 for(auto& B:Blocks)if(B.Gone||Edges.Contains(int(&B-Blocks.GetData()))){
  auto T=B.Pose;
  if(Active)T.SetLocation({0,0,-100000});
  B.Batch->UpdateInstanceTransform(B.Index,T,true,true,true);
 }
 for(auto* Box:Broken)Reveal(Box,!Active);
 if(Active){
  for(auto& It:Furniture)if(!Loose.Contains(It.Key)){
   Loose.Add(It.Key);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
  }
 }
 for(int32 I=0;I<Loose.Num();I++){
  auto* Box=Loose[I];
  const auto* Home=Furniture.Find(Box);
  if(!Active){
   Speeds[I]=Box->GetPhysicsLinearVelocity();
   Spins[I]=Box->GetPhysicsAngularVelocityInDegrees();
   InitialPoses.Add(Box,Box->GetComponentTransform());
   Box->SetSimulatePhysics(false);
   if(Home)Box->SetWorldTransform(*Home);
   else Reveal(Box,false);
  }else{
   Reveal(Box,true);
   if(auto* Pose=InitialPoses.Find(Box))Box->SetWorldTransform(*Pose);
   Box->SetSimulatePhysics(true);
   Box->SetPhysicsLinearVelocity(Speeds[I]);
   Box->SetPhysicsAngularVelocityInDegrees(Spins[I]);
  }
 }
}

void ACampusMode::ResetScene(){
 const bool Active=Sandbox;
 Switch(false);
 for(auto* Box:Loose)if(!Furniture.Contains(Box))Box->DestroyComponent();
 for(auto& Mark:Scars)Mark.Value->DestroyComponent();
 for(auto& Pair:Edges)Pair.Value->DestroyComponent();
 Edges.Reset();Masks.Reset();
 Scars.Reset();Rim.Reset();Islands=0;
 Queue.Reset();Falling.Reset();Dropped=Chains=0;MaxTilt=0;
 Loose.Reset();Broken.Reset();Speeds.Reset();Spins.Reset();InitialPoses.Reset();
 for(auto& B:Blocks)B.Gone=false;
 HitCount=0;
 if(!Test&&!Shot){Variation=FMath::Rand();Shapes.Initialize(Variation^9127);}
 Switch(Active);
}

void ACampusMode::BreakPart(UStaticMeshComponent* Part,FVector Point,FVector Direction){
 if(!Sandbox||!Targets.Contains(Part)||!Part->IsVisible())return;
 const bool Glass=Part->ComponentHasTag("glass");
 const auto D=Part->GetComponentScale()*100.;
 const auto R=Part->GetComponentQuat();
 const int NY=Glass?5:3, NZ=Glass?3:2;
 FRandomStream Rand(Variation^(731+HitCount++));
 Broken.Add(Part);Reveal(Part,false);
 for(int I=0;I<NY;I++)for(int J=0;J<NZ;J++){
  const FVector Cell(D.X,D.Y/NY,D.Z/NZ);
  const FVector C=Part->GetComponentLocation()+R.RotateVector({0,Cell.Y*(I+.5-NY*.5),Cell.Z*(J+.5-NZ*.5)});
  auto* Chip=SpawnBox(C,Cell*.93,Glass?FColor(117,192,216):FColor(167,155,140),Glass?"glass":"stone",Part->GetComponentRotation().Yaw,true);
  Chip->SetStaticMesh(Rocks[Glass?Rand.RandRange(4,5):Rand.RandRange(0,3)]);
  if(!Glass){Chip->SetMaterial(0,Concrete);Chip->ComponentTags.Add("rubble");}
  Chip->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
  Vary(Chip);
  Chip->SetSimulatePhysics(true);
  Chip->SetMassOverrideInKg(NAME_None,Glass?.5f:4.f);
  Chip->SetPhysicsLinearVelocity(Direction*Rand.FRandRange(140,360)+(C-Point).GetSafeNormal()*115+Rand.VRand()*85);
  Chip->SetPhysicsAngularVelocityInDegrees(Rand.VRand()*Rand.FRandRange(90,420));
  Loose.Add(Chip);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
 }
 Trim();
}

void ACampusMode::Trim(){
 const int Limit=Quality==0?72:Quality==1?180:360;
 while(Loose.Num()>Limit+Furniture.Num()){
  int I=Furniture.Num();
  while(I<Loose.Num()&&Loose[I]->ComponentHasTag("slab"))++I;
  if(I==Loose.Num())I=Furniture.Num();
  RemoveLoose(I);
 }
}

void ACampusMode::RemoveLoose(int I){
  Falling.Remove(Loose[I]);
  if(Hand->GetGrabbedComponent()==Loose[I])Hand->ReleaseComponent();
  InitialPoses.Remove(Loose[I]);
  Loose[I]->DestroyComponent();Loose.RemoveAt(I);Speeds.RemoveAt(I);Spins.RemoveAt(I);
}

void ACampusMode::Launch(FVector Direction){
 if(auto* Held=Hand->GetGrabbedComponent()){
  Hand->ReleaseComponent();
  Held->SetPhysicsLinearVelocity(Direction*1450.);
  // Check the first 50 ms immediately. A hitch can otherwise let Chaos
  // bounce a thrown object before the next game-thread velocity sample.
  FHitResult Hit;
  FCollisionQueryParams Params;
  Params.AddIgnoredComponent(Held);
  const FVector Origin=Held->GetComponentLocation();
  if(GetWorld()->SweepSingleByChannel(Hit,Origin,Origin+Direction*72.5,Held->GetComponentQuat(),ECC_Visibility,FCollisionShape::MakeBox(Held->GetComponentScale()*49),Params)){
   auto* Target=Cast<UStaticMeshComponent>(Hit.GetComponent());
   if(Test)UE_LOG(LogTemp,Display,TEXT("THROW first contact %s at %s"),*GetNameSafe(Target),*Hit.ImpactPoint.ToString());
   if(Targets.Contains(Target))BreakPart(Target,Hit.ImpactPoint,Direction);
  }
 }
}

void ACampusMode::CheckImpact(){
 // Sweep fast rigid bodies before the next physics step to catch thin panes.
 const double Dt=FMath::Clamp(double(GetWorld()->GetDeltaSeconds())+.008,.016,.06);
 for(auto* Box:Loose){
  const FVector Vel=Box->GetPhysicsLinearVelocity();
  if(Vel.SizeSquared()<FMath::Square(Furniture.Contains(Box)?495.:840.)||Hand->GetGrabbedComponent()==Box)continue;
  const auto At=Box->GetComponentLocation();
  FHitResult Hit;
  FCollisionQueryParams Params;
  Params.AddIgnoredComponent(Box);
  if(GetWorld()->SweepSingleByChannel(Hit,At,At+Vel*Dt,Box->GetComponentQuat(),ECC_Visibility,FCollisionShape::MakeBox(Box->GetComponentScale()*49),Params)){
   auto* Other=Cast<UStaticMeshComponent>(Hit.GetComponent());
   if(Targets.Contains(Other)){
    BreakPart(Other,Hit.ImpactPoint,Vel.GetSafeNormal());
    return;
   }
  }
 }
}

void ACampusMode::Tick(float Dt){
 Super::Tick(Dt);
 auto* PC=GetWorld()->GetFirstPlayerController();
 if(!PC||!PC->GetPawn()||!Campus||Targets.IsEmpty())return;
 APawn* Pawn=PC->GetPawn();
 if(Age==0){
  Pawn->SetActorLocation(Start);
  PC->SetControlRotation(FRotator(17,-10,0));
  PC->SetInputMode(FInputModeGameOnly());
 }
 Age+=Dt;
 if(PC->WasInputKeyJustPressed(EKeys::M))LargeMap=!LargeMap;
 if(PC->WasInputKeyJustPressed(EKeys::F6))Switch(!Sandbox);
 if(PC->WasInputKeyJustPressed(EKeys::F7))ResetScene();
 if(PC->WasInputKeyJustPressed(EKeys::PageDown)||PC->WasInputKeyJustPressed(EKeys::PageUp)){
  // Campus-local X/Z and heading for fast travel between districts.
  static const FVector Stops[]={{-30,-17,0},{-64,-70,0},{-64,-119,0},{49,-21,0},{61,-119,0},
   {0,-163,0},{-133,-189,0},{70,-318,90},{-80,-334,0},{-214,-330,-90},{0,18,0}};
  const int Count=UE_ARRAY_COUNT(Stops);
  CampusStop=(CampusStop+Count+(PC->WasInputKeyJustPressed(EKeys::PageUp)?-1:1))%Count;
  const FVector P=Stops[CampusStop];
  Hand->ReleaseComponent();
  Pawn->TeleportTo({-(P.Y+43)*100,(P.X+30)*100,150},FRotator(0,P.Z,0));
  PC->SetControlRotation(FRotator(14,P.Z,0));
 }
 if(PC->WasInputKeyJustPressed(EKeys::F8))SetTier((Quality+1)%3);
 if(PC->WasInputKeyJustPressed(EKeys::Home)||Pawn->GetActorLocation().Z< -350){
  Hand->ReleaseComponent();
  Pawn->SetActorLocation(Start);
  PC->SetControlRotation(FRotator(17,-10,0));
 }
 if(PC->WasInputKeyJustPressed(EKeys::Escape))PC->ConsoleCommand(TEXT("quit"));
 Focus.Empty();
 if(Sandbox){
  FVector Eye;FRotator Look;PC->GetPlayerViewPoint(Eye,Look);
  const auto Dir=Look.Vector();
  if(PC->WasInputKeyJustPressed(EKeys::C)){Cannon=!Cannon;Hand->ReleaseComponent();}
  Fly(Eye);
  Equip(Eye,Look);
  if(Cannon){
   if(PC->IsInputKeyDown(EKeys::LeftMouseButton)&&Age-FireTime>.58f){
    FHitResult Aim;
    const FVector End=Eye+Dir*20000;
    const bool Found=GetWorld()->LineTraceSingleByChannel(Aim,Eye,End,ECC_Visibility,FCollisionQueryParams(NAME_None,false,Pawn));
    Fire(Eye,Found?FVector(Aim.ImpactPoint):End);
   }
  }else{
  FHitResult Hit;
  GetWorld()->LineTraceSingleByChannel(Hit,Eye,Eye+Dir*520,ECC_Visibility,FCollisionQueryParams(NAME_None,false,Pawn));
  auto* Box=Hit.GetComponent();
  auto* Target=Cast<UStaticMeshComponent>(Box);
  const bool Strike=Targets.Contains(Target);
  const bool Grab=Box&&Box->IsSimulatingPhysics();
  if(Strike)Focus=Box->ComponentHasTag("glass")?TEXT("GLASS"):TEXT("TILE");
  if(Grab)Focus=TEXT("GRAB");
  if(PC->WasInputKeyJustPressed(EKeys::RightMouseButton)&&Grab){
   GripDistance=FMath::Clamp(Hit.Distance,115.f,325.f);
   GripYaw=Box->GetComponentRotation().Yaw-Look.Yaw;
   Hand->GrabComponentAtLocationWithRotation(Box,NAME_None,Box->GetComponentLocation(),Box->GetComponentRotation());
  }
  if(PC->WasInputKeyJustReleased(EKeys::RightMouseButton))Hand->ReleaseComponent();
  if(Hand->GetGrabbedComponent()){
   Focus=TEXT("THROW");
   GripYaw+=(PC->IsInputKeyDown(EKeys::E)-PC->IsInputKeyDown(EKeys::Q))*Dt*110;
   GripDistance=FMath::Clamp(GripDistance+PC->GetInputAnalogKeyState(EKeys::MouseWheelAxis)*15.f,95.f,355.f);
   Hand->SetTargetLocationAndRotation(Eye+Dir*GripDistance,FRotator(0,Look.Yaw+GripYaw,0));
   if(PC->WasInputKeyJustPressed(EKeys::LeftMouseButton))Launch(Dir);
  }else if(Strike&&PC->WasInputKeyJustPressed(EKeys::LeftMouseButton))BreakPart(Target,Hit.ImpactPoint,Dir);
  }
  AdvanceFracture(Dt);
  CheckImpact();
 }
 if(Test||Shot)Verify();
}

void ACampusMode::Verify(){
 if(Age>120){FPlatformMisc::RequestExitWithStatus(false,4);return;}
 if(Shot){
  if(Stage==0&&Age>2&&!Sandbox)Switch(true);
  if(Stage==2&&Age>8.6&&!FScreenshotRequest::IsScreenshotRequested()){
   auto* PC=GetWorld()->GetFirstPlayerController();
   PC->GetPawn()->SetActorLocation({-1830,-2950,108});
   PC->SetControlRotation(FRotator(9,-7,0));
   Blast({-695,-3100,300},{-1,0,0});
   Stage=3;
  }
  if(Stage==3&&Age-DustTime>.25&&!FScreenshotRequest::IsScreenshotRequested()){
   FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("Burst.png"),true,false);
   Stage=7;
  }
  if(Stage==7&&Age>12.2){
   FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("Wall.png"),true,false);
   Stage=4;
  }
  if(Age>5.3&&Stage==0&&FireTime<0){
   FVector Eye;FRotator Look;
   GetWorld()->GetFirstPlayerController()->GetPlayerViewPoint(Eye,Look);
   Fire(Eye,{-1146,-100,960});
  }
  if(Stage==0&&ShotTime==0&&!Pulses.IsEmpty()&&Age-FireTime>.17){
   FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("Flight.png"),true,false);
   ShotTime=Age;
  }
  if(Age>6.63&&Stage==0){
   FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("Jiezi.png"),true,false);
   Stage=1;
  }else if(Age>8&&Stage==1&&!FScreenshotRequest::IsScreenshotRequested()){
   FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("Settled.png"),true,false);
   Stage=2;
  }else if(Age>13&&Stage==4&&!FScreenshotRequest::IsScreenshotRequested()){
   auto* PC=GetWorld()->GetFirstPlayerController();
   PC->GetPawn()->SetActorLocation({2500,-3450,140});
   PC->SetControlRotation(FRotator(15,0,0));
   ShotTime=Age;Stage=8;
  }else if(Stage==8&&Age-ShotTime>1.5){
   Blast({4200,-3450,650},{-1,0,0});
   ShotTime=Age;Stage=9;
  }else if(Stage==9&&Age-ShotTime>.28){
   FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("District.png"),true,false);
   Stage=10;
  }else if(Stage==10&&Age-ShotTime>2&&!FScreenshotRequest::IsScreenshotRequested()){
   FPlatformMisc::RequestExit(false);Stage=5;
  }
  return;
 }
 auto Check=[](bool Ok,const TCHAR* Msg){
  if(!Ok){
   UE_LOG(LogTemp,Error,TEXT("JIEZI FAIL %s"),Msg);
   FPlatformMisc::RequestExitWithStatus(false,3);
  }
  return Ok;
 };
 if(Stage==0&&Age>.3f){
  for(auto Mesh:Rocks)if(!Check(Mesh!=Cube,TEXT("fragment mesh")))return;
  if(!Check(Probe&&Targets.Num()==115&&Furniture.Num()==9,TEXT("components")))return;
  Switch(true);
  BreakPart(Probe,Probe->GetComponentLocation(),FVector::ForwardVector);
  if(!Check(!Probe->IsVisible()&&Loose.Num()==24&&Loose.Last()->IsSimulatingPhysics(),TEXT("fracture")))return;
  Initial=Loose.Last()->GetComponentLocation();
  ShotTime=Age;Stage=1;
 }else if(Stage==1&&Age-ShotTime>.3){
  const FVector Now=Loose.Last()->GetComponentLocation();
  if(!Check(!Now.Equals(Initial,2),TEXT("motion")))return;
  Switch(false);
  if(!Check(Probe->IsVisible()&&!Loose.Last()->IsVisible()&&Probe->IsCollisionEnabled(),TEXT("walk")))return;
  Switch(true);
  if(!Check(!Probe->IsVisible()&&Loose.Last()->IsVisible()&&Now.Equals(Loose.Last()->GetComponentLocation(),1.),TEXT("resume")))return;
  ResetScene();
  if(!Check(Probe->IsVisible()&&Loose.Num()==9&&Broken.IsEmpty(),TEXT("reset")))return;
  // The furniture map has no stable iteration order. Start in clear space
  // in the foyer facing the central pane, so the test cannot hit a desk or the ceiling.
  auto* Prop=Loose[1];
  Prop->SetWorldLocation(FVector(-359,186,194),false,nullptr,ETeleportType::TeleportPhysics);
  Hand->GrabComponentAtLocationWithRotation(Prop,NAME_None,Prop->GetComponentLocation(),FRotator::ZeroRotator);
  Launch(FVector::ForwardVector);
  Stage=2;ShotTime=Age;
 }else if(Stage==2&&Age-ShotTime>.4){
  if(!Check(HitCount>0&&Broken.ContainsByPredicate([](auto* B){return B->ComponentHasTag("hall/2");}),TEXT("throw")))return;
  Switch(false);ResetScene();
  Switch(true);
  Fire({-2300,-3100,950},{-694,-3100,950});
  if(!Check(HitCount==0&&Pulses.Num()==1,TEXT("flight pending")))return;
  Stage=6;
 }else if(Stage==6&&Pulses.IsEmpty()){
  int Crater=0;for(const auto& B:Blocks)if(B.Gone)++Crater;
  for(const auto& Mark:Scars)if(!Check(!Blocks[Mark.Key].Gone,TEXT("mark owner")))return;
  if(!Check(!Edges.IsEmpty()&&Scars.Num()>0,TEXT("fracture rim")))return;
  if(!Check(Crater>3&&Loose.Num()>9,TEXT("cannon")))return;
  Switch(false);Switch(true);
  Stage=4;ShotTime=Age;
 }else if(Stage==4&&Age-ShotTime>3.8){
  UE_LOG(LogTemp,Display,TEXT("SLAB TEST dropped=%d chained=%d tilt=%.2f"),Dropped,Chains,MaxTilt);
  if(!Check(Dropped>1&&MaxTilt>.12f&&Chains>0,TEXT("cascade")))return;
  int Crater=0;for(const auto& B:Blocks)if(B.Gone)++Crater;
  auto** Found=Loose.FindByPredicate([](auto* L){return L->ComponentHasTag("slab");});
  if(!Check(Found!=nullptr,TEXT("fallen slab")))return;
  auto* Old=*Found;
  const FVector Location=Old->GetComponentLocation();
  Blast(Location,FVector::UpVector);
  if(!Check(!Loose.Contains(Old),TEXT("second hit")))return;
  auto** Child=Loose.FindByPredicate([](auto* L){return L->ComponentHasTag("split");});
  if(!Check(Child!=nullptr,TEXT("new shards")))return;
  auto* Piece=*Child;
  Blast(Piece->GetComponentLocation(),FVector::UpVector);
  if(!Check(!Loose.Contains(Piece),TEXT("third hit")))return;
  for(const auto& Mark:Scars)if(!Check(!Blocks[Mark.Key].Gone,TEXT("orphan mark")))return;
  UE_LOG(LogTemp,Display,TEXT("JIEZI WALLS scars=%d detached=%d"),Scars.Num(),Islands);
  UE_LOG(LogTemp,Display,TEXT("JIEZI REBREAK PASS"));
  ResetScene();
  if(!Check(Edges.IsEmpty()&&Scars.IsEmpty()&&!Blocks.ContainsByPredicate([](const FBlock& B){return B.Gone;}),TEXT("restore")))return;
  UE_LOG(LogTemp,Display,TEXT("JIEZI PANELS %d crater %d"),Blocks.Num(),Crater);
  for(FVector Spot:{FVector(4200,-3450,940),FVector(15900,-10300,850),FVector(30400,-5000,900),FVector(27500,12260,620)}){
   Blast(Spot,{-1,0,0});
   if(!Check(Blocks.ContainsByPredicate([&](const FBlock& B){return B.Gone&&FVector::Dist(B.Pose.GetLocation(),Spot)<400;}),TEXT("campus district")))return;
  }
  ResetScene();
  for(int Round=0;Round<3;++Round){
   Fire(Start,Start+FVector(1800,0,0));
   ResetScene();
   CollectGarbage(RF_NoFlags);
  }
  UE_LOG(LogTemp,Display,TEXT("CAMPUS GC fire PASS"));
  UE_LOG(LogTemp,Display,TEXT("CAMPUS four districts PASS"));
  UE_LOG(LogTemp,Display,TEXT("JIEZI PASS fracture motion walk resume reset throw"));
  Stage=3;FPlatformMisc::RequestExit(false);
 }
}

ACampusWalker::ACampusWalker(){
 PrimaryActorTick.bCanEverTick=true;
 bUseControllerRotationYaw=true;
 GetCharacterMovement()->MaxWalkSpeed=345;
}
void ACampusWalker::Tick(float Dt){
 Super::Tick(Dt);
 auto* PC=Cast<APlayerController>(GetController());
 if(!PC)return;
 float X=0,Y=0;
 PC->GetInputMouseDelta(X,Y);
 auto R=PC->GetControlRotation().GetNormalized();
 R.Yaw+=X*.16f;R.Pitch=FMath::Clamp(R.Pitch+Y*.16,-84.,84.);
 PC->SetControlRotation(R);
 const FRotator Heading(0,R.Yaw,0);
 AddMovementInput(Heading.Vector(),PC->IsInputKeyDown(EKeys::W)-PC->IsInputKeyDown(EKeys::S));
 AddMovementInput(FRotationMatrix(Heading).GetUnitAxis(EAxis::Y),PC->IsInputKeyDown(EKeys::D)-PC->IsInputKeyDown(EKeys::A));
 if(PC->WasInputKeyJustPressed(EKeys::SpaceBar))Jump();
 if(PC->WasInputKeyJustReleased(EKeys::SpaceBar))StopJumping();
}

void ACampusHUD::DrawHUD(){
 Super::DrawHUD();
 auto* Mode=GetWorld()->GetAuthGameMode<ACampusMode>();
 if(!Mode||!Canvas)return;
 const float X=Canvas->SizeX*.5f,Y=Canvas->SizeY*.5f;
 if(PlayerOwner&&PlayerOwner->GetPawn()){
  const float Size=Mode->LargeMap?FMath::Min(X,Y)*1.65f:FMath::Min(190.f,Y*.57f);
  const float CX=Mode->LargeMap?X:2*X-Size*.5f-18,CY=Mode->LargeMap?Y:2*Y-Size*.5f-18;
  const FVector Player=PlayerOwner->GetPawn()->GetActorLocation();
  const FVector Center=Mode->LargeMap?FVector(13200,500,0):Player;
  const float Scale=Size/(Mode->LargeMap?61000.f:17300.f),Half=Size*.5f;
  DrawRect(FLinearColor(.014,.053,.054,.91),CX-Half-3,CY-Half-3,Size+6,Size+6);
  DrawRect(FLinearColor(.093,.19,.15,.94),CX-Half,CY-Half,Size,Size);
  auto DrawFootprint=[&](const FVector4& B,FLinearColor Fill){
   float U=(B.Y-Center.Y)*Scale,V=(Center.X-B.X)*Scale;
   float L=FMath::Max(-Half,float(U-B.W*Scale*.5)),R=FMath::Min(Half,float(U+B.W*Scale*.5));
   float A=FMath::Max(-Half,float(V-B.Z*Scale*.5)),D=FMath::Min(Half,float(V+B.Z*Scale*.5));
   if(L<R&&A<D)DrawRect(Fill,CX+L,CY+A,R-L,D-A);
  };
  for(const auto& Road:Mode->MapRoads)DrawFootprint(Road,FLinearColor(.23,.32,.31));
  DrawFootprint(FVector4(28700,-16800,17500,9300),FLinearColor(.53,.21,.14));
  DrawFootprint(FVector4(28700,-16800,10400,6800),FLinearColor(.13,.35,.19));
  for(const auto& B:Mode->Footprints)DrawFootprint(B,FLinearColor(.55,.66,.63));
  const float PX=CX+(Player.Y-Center.Y)*Scale,PY=CY-(Player.X-Center.X)*Scale;
  float Heading=FMath::DegreesToRadians(PlayerOwner->GetControlRotation().Yaw);
  for(float Side:{-1.f,1.f})DrawLine(PX+10*FMath::Sin(Heading),PY-10*FMath::Cos(Heading),PX-6*FMath::Sin(Heading+Side*.86f),PY+6*FMath::Cos(Heading+Side*.86f),FLinearColor(1,.36,.04),3);
  DrawText(TEXT("N"),FLinearColor::White,CX-4,CY-Half+3);
  DrawText(TEXT("M  MAP"),FLinearColor::White,CX-Half+6,CY+Half-18);
 }
 const FLinearColor Ink=Mode->Focus.IsEmpty()?FLinearColor::White:FLinearColor(.4f,1.f,.7f);
 DrawRect(FLinearColor(.008f,.022f,.03f,.8f),18,18,482,Mode->Sandbox?83:60);
 DrawRect(Mode->Sandbox?FLinearColor(1,.45f,.1f):FLinearColor(.2f,.86f,.72f),18,18,4,Mode->Sandbox?83:60);
 const TCHAR* Tier=Mode->Quality==0?TEXT("Performance"):Mode->Quality==1?TEXT("Balanced"):TEXT("Ultra");
 DrawText(FString::Printf(TEXT("CAMPUS  /  %s    F8 %s    PgUp/PgDn Travel"),Mode->Sandbox?TEXT("SANDBOX"):TEXT("WALK"),Tier),FLinearColor::White,33,26,nullptr,1.25);
 DrawText(TEXT("WASD  Move     F6  Mode     F7  Reset     Home  Return"),FLinearColor::White,33,51);
 if(Mode->Sandbox){
  DrawText(Mode->Cannon?TEXT("C   Pulse cannon   /   Hold LMB to fire     C   Switch tool"):TEXT("C   Grab tool    LMB  Hit / Throw    RMB  Grab    Q/E  Rotate"),FLinearColor::White,33,75);
  DrawRect(Ink,X-7,Y-1,14,2);DrawRect(Ink,X-1,Y-7,2,14);
  DrawText(Mode->Focus,Ink,X+14,Y-8);
 }
}

void ACampusMode::Blast(FVector Point,FVector Normal){
 FRandomStream R(Variation^(1771+HitCount++));
 Refracture(Point,Normal);
 DustTime=Age;DustPoint=Point;DustNormal=Normal;
 if(Dust.IsEmpty()){
  auto* Ball=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Plane.Plane"));
  for(int i=0;i<98;i++){
   auto* Puff=SpawnBox(Point,{1,1,1},FColor(181,169,155),"glass",0,true);
   Puff->SetCollisionEnabled(ECollisionEnabled::NoCollision);
   Puff->SetStaticMesh(Ball);Puff->SetCastShadow(false);Puff->SetVisibility(false);
   auto* M=UMaterialInstanceDynamic::Create(Smoke,Campus);
   Puff->SetMaterial(0,M);
   M->SetVectorParameterValue("Tint",FLinearColor(.17f,.15f,.13f));
   Dust.Add(Puff);
  }
 }
 for(auto* Pane:Targets)
  if(Pane->IsVisible()&&FVector::Dist(Pane->GetComponentLocation(),Point)<327)
   BreakPart(Pane,Point,Normal);
 int Budget=Quality==0?22:Quality==1?46:76;
 TArray<int> Sources;
 for(int Id:LocalBlocks(Point,1000)){
  auto& B=Blocks[Id];
  if(B.Gone)continue;
  const FVector P=B.Pose.GetLocation();
  const double Dist=FVector::Dist(P,Point);
  if(IsPlate(B)){
   if(Dist<525)Schedule(int(&B-Blocks.GetData()),.08f+float(Dist)*.00065f,0,Normal);
   continue;
  }
  const FVector Delta=P-Point;
  const double A=FMath::Atan2(Delta.Z,FVector::DotProduct(Delta,FVector::CrossProduct(Normal,FVector::UpVector)));
  const double Phase=(Variation%613)*.01+HitCount;
  const double Edge=319.+53.*FMath::Sin(A*3+Phase)+28.*FMath::Cos(A*7-Phase)+R.FRandRange(-15,15);
  const FVector Bounds=B.Pose.GetScale3D()*100.;
  const bool TrimPiece=Bounds.Z<24&&Bounds.GetMax()>65;
  if(Dist>Edge+(TrimPiece?Bounds.GetMax()*.46:0.))continue;
  B.Gone=true;
  auto Hidden=B.Pose;
  Hidden.SetLocation({0,0,-100000});
  B.Batch->UpdateInstanceTransform(B.Index,Hidden,true,true,true);
  if(B.Pose.GetScale3D().GetMax()>=.12)Sources.Add(int(&B-Blocks.GetData()));
 }
 // Distribute the limited number of simulated pieces across the entire silhouette.
 for(int j=0;j<Sources.Num()&&Budget>0;j++){
  Sources.Swap(j,R.RandRange(j,Sources.Num()-1));
  const auto& B=Blocks[Sources[j]];
  const FVector Size=B.Pose.GetScale3D()*100.;
  const FVector P=B.Pose.GetLocation()+B.Pose.GetRotation().RotateVector(Size*R.VRand()*.28);
  const int Count=R.RandRange(1,3);
  for(int i=0;i<Count&&Budget>0;i++,Budget--){
   const FVector V=(P-Point).GetSafeNormal()+Normal*.8+R.VRand()*.7;
   FVector D=Size*FVector(R.FRandRange(.14,.49),R.FRandRange(.17,.56),R.FRandRange(.13,.49));
   D=D.ComponentMax(FVector(3));
   const bool Slab=i==0&&Size.GetMin()>10&&B.Kind!="stone";
   if(Slab)D=Size*.85;
   else if(i==1)D*=.42;
   const bool Masonry=B.Kind=="stone";
   const uint8 Grey=R.RandRange(83,154);
   auto* Bit=SpawnBox(P+V*(Slab?18:65),D,Masonry?FColor(Grey,Grey-4,Grey-10):B.Color,Masonry?"paint":B.Kind,Slab?B.Pose.Rotator().Yaw:R.FRandRange(-180,180),true);
   Bit->SetStaticMesh(Rocks[Masonry?R.RandRange(0,3):R.RandRange(4,5)]);
   if(Masonry){Bit->SetMaterial(0,Concrete);Bit->ComponentTags.Add("rubble");}
   Bit->SetCastShadow(Masonry);
   Bit->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
   Vary(Bit);
   Bit->SetSimulatePhysics(true);
   Bit->SetPhysicsLinearVelocity(V*(Slab?115:R.FRandRange(280,720))+FVector(0,0,Slab?32:175));
   Bit->SetPhysicsAngularVelocityInDegrees(R.VRand()*(Slab?95:520));
   Loose.Add(Bit);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
  }
 }
 CleanWalls(Point,true);
 Trim();
}

void ACampusMode::Equip(FVector Eye,FRotator Look){
 const float T=Age-DustTime;
 if(!Glow){
  Glow=NewObject<UPointLightComponent>(Campus);
  Glow->SetMobility(EComponentMobility::Movable);
  Glow->SetAttenuationRadius(850);
  Glow->SetLightColor(FLinearColor(1,.32f,.065f));
  Glow->SetCastShadows(false);Glow->RegisterComponent();
 }
 Glow->SetWorldLocation(DustPoint+DustNormal*120);
 Glow->SetIntensity(290000.f*FMath::Square(FMath::Max(0.f,1.f-2.f*T)));
 if(T<3.f||Age-ImpactTime<3.f)for(int i=0;i<Dust.Num();i++){
  const FVector V(FMath::Sin(i*7.),FMath::Cos(i*3.),FMath::Sin(i*4.));
  auto* Puff=Dust[i];
  if(i>=32){
   // Short white core, rising orange lobes, then thin glowing embers.
   FRandomStream FX(Variation^(i*193+int(DustTime*100)));
   const bool Spark=i>=54;
   const double Life=Spark?FX.FRandRange(.4,.97):FX.FRandRange(.32,.72);
   const double F=T/Life;
   Puff->SetVisibility(F<1);
   if(F>=1)continue;
   const FVector Axis=(FX.VRand()+DustNormal*.73).GetSafeNormal();
   const double Travel=Spark?FX.FRandRange(220,630):FX.FRandRange(65,190);
   const FVector Pos=DustPoint+DustNormal*96+Axis*(Travel*(1-FMath::Square(1-F)))+
    FVector::UpVector*((Spark?-225.:170.)*F*F);
   const FVector View=(Eye-Pos).GetSafeNormal();
   const FVector Sweep=Axis*(Travel*2*(1-F))-FVector::UpVector*(450*F);
   const double Size=FX.FRandRange(.85,2.1)*(.55+FMath::Sin(F*PI));
   const FVector Scale=Spark?FVector(.38*(1-F)+.09,.047,1):FVector(Size,Size*(1+F),1);
   Puff->SetWorldTransform(FTransform(FRotationMatrix::MakeFromZX(View,Spark?Sweep:FVector::RightVector).ToQuat(),Pos,Scale));
   auto* Ember=CastChecked<UMaterialInstanceDynamic>(Puff->GetMaterial(0));
   Ember->SetVectorParameterValue("Tint",Spark?FLinearColor(36,7,.33):FLinearColor(18,3,.08)*(1-F)+FLinearColor(35,26,9)*FMath::Max(0.,1-7*F));
   Ember->SetScalarParameterValue("Alpha",(1-F*F)*(Spark?1.:.92));
   continue;
  }
  // Low spreading dust from a falling panel is independent of the hot plume.
  if(i<10&&ImpactTime>0&&Age-ImpactTime<2.6f){
   const float Elapsed=Age-ImpactTime;
   const float Ring=1.f-FMath::Exp(-2.6f*Elapsed);
   const FVector Offset=FVector(V.X,V.Y,0).GetSafeNormal()*(45+235*Ring)+FVector(0,0,35+Elapsed*(30+i*5));
   const FVector Origin=ImpactPoint+Offset;
   Puff->SetVisibility(true);
   Puff->SetWorldTransform(FTransform(FRotationMatrix::MakeFromZ(Eye-Origin).ToQuat(),Origin,FVector(1+2.5*Ring,1+Ring,1)));
   auto* Ash=CastChecked<UMaterialInstanceDynamic>(Puff->GetMaterial(0));
   Ash->SetVectorParameterValue("Tint",FLinearColor(.26,.224,.181));
   Ash->SetScalarParameterValue("Alpha",.76f*FMath::Square(1.f-Elapsed/2.6f));
   continue;
  }
  Puff->SetVisibility(T<2.7f);
  if(T>=2.7f)continue;
  const float Drift=1.f-FMath::Exp(-2.2f*T);
  FVector Center=DustPoint+(V+DustNormal*.7)*(55+225*Drift)+FVector(0,28*T,(i%3?60:-115)*T);
  Center.Z=FMath::Max(45.,Center.Z);
  Puff->SetWorldLocation(Center);
  Puff->SetWorldRotation(FRotationMatrix::MakeFromZ(Eye-Puff->GetComponentLocation()).Rotator());
  Puff->SetWorldScale3D(FVector((1.15+Drift*2.5+T*.6)*(1+i%4*.19)));
  auto* M=CastChecked<UMaterialInstanceDynamic>(Puff->GetMaterial(0));
  M->SetScalarParameterValue("Alpha",.63f*FMath::Square(FMath::Max(0.f,1.f-T/2.7f)));
  float Grey=.048f+.026f*(i%6)+.048f*T+.035f*V.Z;
  M->SetVectorParameterValue("Tint",FLinearColor(Grey,Grey*.92f,Grey*.8f)+FLinearColor(2,.6f,.08f)*FMath::Max(0.f,1.f-T*4));
 }
 if(!Flash){
  Flash=NewObject<UPointLightComponent>(Campus);
  Flash->SetMobility(EComponentMobility::Movable);
  Flash->SetAttenuationRadius(310);
  Flash->SetLightColor(FLinearColor(1,.42f,.08f));
  Flash->SetCastShadows(false);Flash->RegisterComponent();
  auto* TubeMesh=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
  for(int i=0;i<7;i++){
   auto* Tube=SpawnBox(Eye,{1,1,1},i==2||i==5?FColor(235,134,38):i%2?FColor(49,61,68):FColor(105,119,126),"metal",0,true);
   Tube->SetCollisionEnabled(ECollisionEnabled::NoCollision);
   Tube->SetCastShadow(false);
   Tube->SetStaticMesh(TubeMesh);Barrel.Add(Tube);
  }
 }
 const float Kick=FMath::Clamp(1.f-(Age-FireTime)*5.f,0.f,1.f);
 const double Width[]={19,17,17.6,14,15,15.5,16};
 const double Length[]={9,14,3,25,5,3,5};
 double X=18.-Kick*9;
 const FQuat Q=Look.Quaternion();
 for(int i=0;i<7;i++){
  auto* Tube=Barrel[i];Tube->SetVisibility(Cannon);
  Tube->SetWorldTransform(FTransform(Q*FQuat(FVector::RightVector,PI*.5),
    Eye+Q.RotateVector({X+Length[i]*.5,21,-18}),FVector(Width[i],Width[i],Length[i])/100.));
  X+=Length[i];
 }
 Flash->SetWorldLocation(Eye+Q.RotateVector({X+9,21,-18}));
 Flash->SetIntensity(Cannon?Kick*Kick*18000:0);
}

bool ACampusMode::IsPlate(const FBlock& B) const{
 const auto D=B.Pose.GetScale3D();
 return B.Kind=="stone"&&D.X>1.55&&D.Y>1.55&&D.Z<=.36&&D.Z>=.14;
}

void ACampusMode::Schedule(int Index,float Delay,int Generation,FVector Push){
 if(Generation>4||Queue.Num()>=48||Blocks[Index].Gone)return;
 for(auto& Job:Queue)if(Job.Index==Index){
  Job.Delay=FMath::Min(Job.Delay,Delay);return;
 }
 Queue.Add(FDrop{Index,Delay,Generation,Push});
}

void ACampusMode::Detach(const FDrop& Drop){
 auto& B=Blocks[Drop.Index];
 if(B.Gone)return;
 B.Gone=true;
 auto Hidden=B.Pose;Hidden.SetLocation({0,0,-100000});
 B.Batch->UpdateInstanceTransform(B.Index,Hidden,true,true,true);
 const FVector P=B.Pose.GetLocation();
 const auto D=B.Pose.GetScale3D()*100.;
 const FVector Out=Drop.Push.GetSafeNormal2D();
 FRandomStream R(Variation^(231+Drop.Index));
 // Generate a new footprint for each slab. Its convex collision uses the same rim.
 auto* Plate=NewObject<UProceduralMeshComponent>(Campus);
 Plate->SetWorldTransform(B.Pose);
 Plate->SetCollisionProfileName(TEXT("BlockAllDynamic"));
 Plate->SetGenerateOverlapEvents(false);
 Plate->bUseComplexAsSimpleCollision=false;
 Plate->RegisterComponent();
 FRandomStream Grain(Variation^(Drop.Index*7919+HitCount));
 TArray<FVector> Top,Bottom,Hull;
 const int N=Grain.RandRange(29,43);
 const double Phase=Grain.FRandRange(0,6.28);
 for(int i=0;i<N;i++){
  const double Angle=Phase+2*PI*(i+Grain.FRandRange(-.23,.23))/N;
  const FVector Axis(FMath::Cos(Angle),FMath::Sin(Angle),0);
  const double Radius=(.78+.14*FMath::Cos(3*Angle+Phase)+.09*FMath::Sin(5*Angle)+Grain.FRandRange(-.1,.09))*48/Axis.GetAbsMax();
  const FVector Edge=Axis*Radius;
  Top.Add(Edge+FVector(0,0,50));
  Bottom.Add(Edge*Grain.FRandRange(.84,1.06)-FVector(0,0,50));
  Hull.Add(Top.Last());Hull.Add(Bottom.Last());
 }
 TArray<FVector> V,Normals;
 TArray<FVector2D> UV;
 TArray<int32> Ind;
 auto FaceTri=[&](FVector a,FVector b,FVector c,bool Cap){
  const int k=V.Num();
  const FVector n=(b-a).Cross(c-a).GetSafeNormal();
  Ind.Append({k,k+2,k+1});
  for(FVector v:{a,b,c}){
   V.Add(v);Normals.Add(n);
   UV.Add(FVector2D(Cap?v.X/30:(v.X+v.Y)/30,Cap?v.Y/30:v.Z/100));
  }
 };
 for(int i=0;i<N;i++){
  int j=(i+1)%N;
  FaceTri({0,0,50},Top[i],Top[j],true);
  FaceTri({0,0,-50},Bottom[j],Bottom[i],true);
  FaceTri(Top[i],Bottom[i],Bottom[j],false);
  FaceTri(Top[i],Bottom[j],Top[j],false);
 }
 Plate->CreateMeshSection(0,V,Ind,Normals,UV,TArray<FColor>(),TArray<FProcMeshTangent>(),false);
 Plate->SetMaterial(0,Concrete);
 Plate->AddCollisionConvexMesh(Hull);
 Plate->ComponentTags.Add("slab");
 Plate->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
 Plate->SetSimulatePhysics(true);
 Plate->SetMassOverrideInKg(NAME_None,185.f);
 Plate->SetPhysicsLinearVelocity(Out*(Drop.Generation?66.:185.)+FVector(0,0,-68));
 Plate->SetPhysicsAngularVelocityInDegrees(FVector(R.FRandRange(-50,50),R.FRandRange(76,127),R.FRandRange(-18,18)));
 Loose.Add(Plate);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
 Falling.Add(Plate,Drop.Generation);
 ++Dropped;
 // Give the neighbouring cladding its own short shedding phase.
 for(auto* Pane:Targets){
  if(!Pane->IsVisible()||!Pane->ComponentHasTag("glass"))continue;
  const auto Q=Pane->GetComponentLocation();
  if(FMath::Abs(Q.Z-P.Z)<225&&FVector::Dist2D(P,Q)<D.X*.5+135)
   BreakPart(Pane,Q,Out);
 }
 int Chips=0;
 for(int Id:LocalBlocks(P,D.X+500)){
  auto& Face=Blocks[Id];
  if(Face.Gone||IsPlate(Face))continue;
  const auto Q=Face.Pose.GetLocation();
  const double Spread=D.X*.5+(Face.Kind=="stone"?86.:144.);
  const double Radius=FMath::Square((Q.Z-P.Z)/200.)+FMath::Square(FVector::Dist2D(P,Q)/Spread);
  if(Radius>1.64)continue;
  const double Jag=(Face.Pose.GetScale3D().Z<.24?.24:0.)+.21*FMath::Sin(Q.Y*.035+Q.X*.026+Q.Z*.018)+.13*FMath::Cos(Q.Z*.09-Q.X*.057);
  if(Radius>1.+Jag+R.FRandRange(-.10,.10))continue;
  Face.Gone=true;
  Hidden=Face.Pose;Hidden.SetLocation({0,0,-100000});
  Face.Batch->UpdateInstanceTransform(Face.Index,Hidden,true,true,true);
  if(++Chips>6)continue;
  auto* Chip=SpawnBox(Q,FVector(R.FRandRange(9,35),R.FRandRange(12,49),R.FRandRange(5,23)),Face.Color,"paint",0,true);
  Chip->SetStaticMesh(Rocks[R.RandRange(0,3)]);
  Chip->SetMaterial(0,Concrete);Chip->ComponentTags.Add("rubble");
  Chip->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
  Vary(Chip);
  Chip->SetSimulatePhysics(true);
  Chip->SetPhysicsLinearVelocity(Out*170+R.VRand()*120);
  Chip->SetPhysicsAngularVelocityInDegrees(R.VRand()*320);
  Loose.Add(Chip);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
 }
 CleanWalls(P,false);
 Trim();
}

void ACampusMode::AdvanceFracture(float Dt){
 for(auto& Job:Queue)Job.Delay-=Dt;
 for(int i=Queue.Num()-1;i>=0;i--)if(Queue[i].Delay<=0){
  const FDrop Drop=Queue[i];Queue.RemoveAtSwap(i);
  Detach(Drop);
 }
 for(auto It=Falling.CreateIterator();It;++It){
  auto* Plate=It.Key();
  const auto V=Plate->GetPhysicsLinearVelocity();
  MaxTilt=FMath::Max(MaxTilt,float(1.-FMath::Abs(Plate->GetUpVector().Z)));
  if(!Plate->IsAnyRigidBodyAwake()||It.Value()>=4){It.RemoveCurrent();continue;}
  if(V.Z> -100)continue;
  const FVector P=Plate->GetComponentLocation();
  const auto Half=Plate->Bounds.BoxExtent;
  const double Bottom=P.Z-Half.Z;
  // Only propagate to the nearest panel inside the falling plate's swept underside.
  int Next=INDEX_NONE;
  double Best=Half.GetMax();
  for(int i:LocalBlocks(P,Best)){
   const auto& B=Blocks[i];if(B.Gone||!IsPlate(B))continue;
   const auto Q=B.Pose.GetLocation();
   const double Gap=Bottom-Q.Z;
   if(Gap< -38||Gap>35-V.Z*FMath::Min(Dt,.05f))continue;
   const double Distance=FVector::Dist2D(P,Q);
   if(Distance<Best){Best=Distance;Next=i;}
  }
  if(Next!=INDEX_NONE){
   Schedule(Next,.035f,It.Value()+1,V.GetSafeNormal2D());
   ++Chains;
   if(Age-ImpactTime>.44f){
    ImpactPoint=Blocks[Next].Pose.GetLocation();
    ImpactTime=Age;
   }
   It.RemoveCurrent();
  }
 }
}

// A floor falls intact on first release. Later hits split loose concrete, including sleeping bodies.
int ACampusMode::Refracture(FVector Point,FVector Normal){
 struct FVictim {int Index;double Distance;};
 TArray<FVictim> Hits;
 for(int I=0;I<Loose.Num();++I){
  auto* Body=Loose[I];
  if(!Body->ComponentHasTag("slab")&&!Body->ComponentHasTag("rubble"))continue;
  auto Pose=Body->GetComponentTransform();
  const FVector Local=Pose.InverseTransformPositionNoScale(Point);
  const FVector Extent=Pose.GetScale3D()*50.;
  const double Gap=(Local.GetAbs()-Extent).ComponentMax(FVector::ZeroVector).Size();
  if(Gap<156)Hits.Add(FVictim{I,Gap});
 }
 Hits.Sort([](const FVictim& A,const FVictim& B){return A.Distance<B.Distance;});
 if(Hits.Num()>16)Hits.SetNum(16);
 Hits.Sort([](const FVictim& A,const FVictim& B){return A.Index>B.Index;});
 FRandomStream R(Variation^(HitCount+813));
 int Slots=Quality==0?34:Quality==1?66:100;
 for(auto H:Hits){
  auto* Old=Loose[H.Index];
  const auto Pose=Old->GetComponentTransform();
  const FVector D=Pose.GetScale3D()*100;
  const FVector Velocity=Old->GetPhysicsLinearVelocity();
  const bool Large=Old->ComponentHasTag("slab");
  RemoveLoose(H.Index);
  if(D.GetMax()<18)continue;
  const int N=Large?R.RandRange(4,6):2;
  const FVector Cell=D/FVector(N,N,1);
  for(int X=0;X<N&&Slots>0;X++)for(int Y=0;Y<N&&Slots>0;Y++,Slots--){
   FVector Local=Cell*FVector(X+R.FRandRange(.19,.81)-N*.5,Y+R.FRandRange(.19,.81)-N*.5,0);
   const FVector P=Pose.TransformPositionNoScale(Local);
   FVector S=Cell*R.FRandRange(.48,.91);
   S.Z=FMath::Min(S.Z,Cell.GetMax()*.55);
   S=S.ComponentMax(FVector(3.));
   auto* Bit=SpawnBox(P,S,FColor(135,130,122),"paint",0,true);
   Bit->SetStaticMesh(Rocks[R.RandRange(0,3)]);
   Bit->SetWorldRotation(Pose.GetRotation());
   Bit->SetMaterial(0,Concrete);
   Bit->ComponentTags.Add("rubble");
   if(Large)Bit->ComponentTags.Add("split");
   Bit->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
   Vary(Bit);
   Bit->SetSimulatePhysics(true);
   Bit->SetPhysicsLinearVelocity(Velocity*.35+Normal*185+(P-Point).GetSafeNormal()*265+R.VRand()*122+FVector(0,0,112));
   Bit->SetPhysicsAngularVelocityInDegrees(R.VRand()*370);
   Loose.Add(Bit);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
  }
 }
 return Hits.Num();
}

void ACampusMode::Scar(int Index,FVector P,FVector Dimensions,FQuat Rotation,bool Stone){
 if(Scars.Num()>=1800)return;
 auto* Mark=SpawnBox(P,Dimensions,Stone?FColor(121,112,102):FColor(38,32,29),"paint",0,true);
 Mark->SetCollisionEnabled(ECollisionEnabled::NoCollision);
 Mark->SetWorldRotation(Rotation);
 Mark->SetCastShadow(Stone);
 if(Stone){
  Mark->SetStaticMesh(Rocks[(Index+Scars.Num())%4]);
  Mark->SetMaterial(0,Concrete);
 }
 Scars.Add(Index,Mark);
}

void ACampusMode::CleanWalls(FVector Point,bool Cracks){
 FRandomStream R(Variation^(819+HitCount));
 int LooseBudget=22,RayBudget=18;
 TArray<int> Plates;
 for(int k:LocalBlocks(Point,1700))if(!Blocks[k].Gone&&IsPlate(Blocks[k]))Plates.Add(k);
 for(const auto& G:Walls){
  const int N=G.Across*G.Rows;
  const auto& First=Blocks[G.Base];
  const FVector Ext=First.Pose.GetScale3D()*100.;
  const auto Rot=First.Pose.GetRotation();
  const FVector U=Rot.RotateVector(G.AlongX?FVector::ForwardVector:FVector::RightVector);
  const FVector Z=FVector::UpVector;
  const FVector W=FVector::CrossProduct(U,Z);
  const double Width=G.AlongX?Ext.X:Ext.Y,Depth=G.AlongX?Ext.Y:Ext.X;
  const FVector Origin=First.Pose.GetLocation();
  const FVector Delta=Point-Origin;
  const double X=Delta.Dot(U),Y=Delta.Z,H=Delta.Dot(W);
  if(FMath::Abs(H)>750||X< -750||X>Width*G.Across+750||Y< -750||Y>Ext.Z*G.Rows+750)continue;
  auto Live=[&](int i){return i>=0&&i<N&&!Blocks[G.Base+i].Gone;};
  TBitArray<> Seen(false,N);
  TArray<int> Flood;
  auto Visit=[&](int i){if(Live(i)&&!Seen[i]){Seen[i]=true;Flood.Add(i);}};
  // Seed the wall base and edges touching intact floor panels.
  for(int i=0;i<N;i+=G.Rows)Visit(i);
  if(G.Rows>=3&&G.Across>=2){
   for(int i=0;i<N;i++){
    if(!Live(i)||Seen[i])continue;
    if(i>=G.Rows&&i<N-G.Rows&&i%G.Rows!=G.Rows-1)continue;
    const FVector C=Blocks[G.Base+i].Pose.GetLocation();
    for(int Id:Plates){
     const auto& Plate=Blocks[Id];
     if(Plate.Gone||!IsPlate(Plate)||FMath::Abs(C.Z-Plate.Pose.GetLocation().Z)>Ext.Z*.5+22)continue;
     auto D=Plate.Pose.InverseTransformPositionNoScale(C).GetAbs()-Plate.Pose.GetScale3D()*50;
     if(D.X<=Ext.X*.5+4&&D.Y<=Ext.Y*.5+4){Visit(i);break;}
    }
   }
  }
  for(int k=0;k<Flood.Num();k++){
   const int i=Flood[k];
   Visit(i-G.Rows);Visit(i+G.Rows);
   if(i%G.Rows)Visit(i-1);
   if(i%G.Rows<G.Rows-1)Visit(i+1);
  }
  for(int i=0;i<N;i++)if(Live(i)&&!Seen[i]){
   auto& B=Blocks[G.Base+i];B.Gone=true;++Islands;
   auto Hidden=B.Pose;Hidden.SetLocation({0,0,-100000});
   B.Batch->UpdateInstanceTransform(B.Index,Hidden,true,true,true);
   if(LooseBudget-->0){
    auto* Bit=SpawnBox(B.Pose.GetLocation(),Ext*.79,B.Color,"paint",Rot.Rotator().Yaw,true);
    Bit->SetStaticMesh(Rocks[R.RandRange(0,3)]);Bit->SetMaterial(0,Concrete);
    Bit->ComponentTags.Add("rubble");
    Bit->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
    Vary(Bit);
    Bit->SetSimulatePhysics(true);
    Bit->SetPhysicsLinearVelocity(R.VRand()*96+FVector(0,0,-65));
    Bit->SetPhysicsAngularVelocityInDegrees(R.VRand()*180);
    Loose.Add(Bit);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
   }
  }
  if(N<4||Depth<6)continue;
  for(int i=0;i<N;i++)if(Live(i)&&!Rim.Contains(G.Base+i)){
   FVector Side;
   if(i>=G.Rows&&!Live(i-G.Rows))Side=-U;
   else if(i+G.Rows<N&&!Live(i+G.Rows))Side=U;
   else if(i%G.Rows&&!Live(i-1))Side=-Z;
   else if(i%G.Rows<G.Rows-1&&!Live(i+1))Side=Z;
   else continue;
   Rim.Add(G.Base+i);
   const FVector Center=Blocks[G.Base+i].Pose.GetLocation();
   if(RayBudget<=0||R.FRand()>(Cracks?.45:.23))continue;
   --RayBudget;
   const FVector Face=(Cracks?H:-H)>=0?W:-W;
   FVector Tip=Center+Face*(Depth*.5+.68)+Side*8;
   const FVector Radial=Center-Point;
   const FVector Dir=((U*Radial.Dot(U)+Z*Radial.Z).GetSafeNormal()-Side*.37).GetSafeNormal();
   const FVector Cross=Face.Cross(Dir);
   const int Length=R.RandRange(10,21);
   double Bend=R.FRandRange(-.5,.5);
   for(int j=0;j<Length;j++){
    Bend=.62*Bend+R.FRandRange(-.53,.53);
    const FVector End=Tip+Dir*R.FRandRange(6,16)+Cross*(Bend*12+R.FRandRange(-4,4));
    const FVector Mid=(End+Tip)*.5;
    int Col=FMath::RoundToInt((Mid-Origin).Dot(U)/Width);
    int Row=FMath::RoundToInt((Mid-Origin).Z/Ext.Z);
    if(Col<0||Col>=G.Across||Row<0||Row>=G.Rows||!Live(Col*G.Rows+Row))break;
    const int WallIndex=G.Base+Col*G.Rows+Row;
    Scar(WallIndex,Mid,{(End-Tip).Size()+.8,2.75-2.42*j/Length,.75},FRotationMatrix::MakeFromXZ(End-Tip,Face).ToQuat(),false);
    if(j>1&&j<Length-3&&R.FRand()<.19){
     FVector Fork=Tip;
     const double Sign=R.FRand()<.5?-1.:1.;
     const int Steps=R.RandRange(3,6);
     for(int k=0;k<Steps;k++){
      const FVector Branch=Dir*R.FRandRange(3,11)+Cross*(Sign*R.FRandRange(3,10)+R.FRandRange(-4,4));
      const FVector At=Fork+Branch*.5;
      const int bx=FMath::RoundToInt((At-Origin).Dot(U)/Width),by=FMath::RoundToInt((At-Origin).Z/Ext.Z);
      if(bx<0||bx>=G.Across||by<0||by>=G.Rows||!Live(bx*G.Rows+by))break;
      Scar(G.Base+bx*G.Rows+by,At,{Branch.Size()+.45,1.35-1.1*k/Steps,.65},FRotationMatrix::MakeFromXZ(Branch,Face).ToQuat(),false);
      Fork+=Branch;
     }
    }
    Tip=End;
   }
  }
 }
 // Cross-check window trims and short wall strips that have their own local grids.
 struct FNear {int Id; FBox Box;};
 TArray<FNear> Nearby;
 for(int i:LocalBlocks(Point,840)){
  const auto& B=Blocks[i];
  if(B.Gone||(B.Pose.GetLocation()-Point).GetAbsMax()>840)continue;
  auto Bounds=FBox(FVector(-50),FVector(50)).TransformBy(B.Pose);
  Nearby.Add(FNear{i,Bounds.ExpandBy(2.5)});
 }
 Nearby.Sort([](const FNear& A,const FNear& B){return A.Box.Min.Z<B.Box.Min.Z;});
 TArray<int> Parent;
 auto Root=[&](int A){
  while(Parent[A]!=A){Parent[A]=Parent[Parent[A]];A=Parent[A];}
  return A;
 };
 for(int i=0;i<Nearby.Num();i++)Parent.Add(i);
 for(int i=0;i<Nearby.Num();i++){
  const auto& Box=Nearby[i].Box;
  for(int j=i+1;j<Nearby.Num()&&Nearby[j].Box.Min.Z<=Box.Max.Z;j++){
   if(Box.Intersect(Nearby[j].Box))Parent[Root(j)]=Root(i);
  }
 }
 TSet<int> Fixed;
 for(int i=0;i<Nearby.Num();i++){
  const auto& Item=Nearby[i];
  if(Item.Box.Min.Z<=3||(Item.Box.GetCenter()-Point).GetAbsMax()>600||IsPlate(Blocks[Item.Id]))
   Fixed.Add(Root(i));
 }
 for(int i=0;i<Nearby.Num();i++){
  if(Fixed.Contains(Root(i)))continue;
  auto& B=Blocks[Nearby[i].Id];
  B.Gone=true;++Islands;
  auto Hidden=B.Pose;Hidden.SetLocation({0,0,-100000});
  B.Batch->UpdateInstanceTransform(B.Index,Hidden,true,true,true);
  if(LooseBudget--<=0)continue;
  auto* Bit=SpawnBox(B.Pose.GetLocation(),B.Pose.GetScale3D()*80,B.Color,B.Kind,B.Pose.Rotator().Yaw,true);
  if(B.Kind!="stone")Bit->SetStaticMesh(Rocks[R.RandRange(4,5)]);
  if(B.Kind=="stone"){
   Bit->SetStaticMesh(Rocks[R.RandRange(0,3)]);
   Bit->SetMaterial(0,Concrete);Bit->ComponentTags.Add("rubble");
  }
  Bit->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
  Vary(Bit);
  Bit->SetSimulatePhysics(true);
  Bit->SetPhysicsAngularVelocityInDegrees(R.VRand()*125);
  Loose.Add(Bit);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
 }
 CutEdges(Point);
 for(auto It=Scars.CreateIterator();It;++It)if(Blocks[It.Key()].Gone){
  It.Value()->DestroyComponent();It.RemoveCurrent();
 }
}

void ACampusMode::Vary(UStaticMeshComponent* Chip){
 if(!Chip->ComponentHasTag("rubble")&&!Chip->ComponentHasTag("glass"))return;
 FVector Size=Chip->GetComponentScale();
 const float Draw=Shapes.FRand();
 const double Factor=.33+.95*FMath::Pow(double(Draw),1.35);
 Size*=Factor*FVector(Shapes.FRandRange(.68,1.13),Shapes.FRandRange(.71,1.12),Shapes.FRandRange(.64,1.14));
 Size[Shapes.RandRange(0,2)]*=Shapes.FRandRange(.38f,.97f);
 Size=Size.ComponentMax(FVector(.018));
 // Rotate the hull inside its original bounds, keeping the thin axis of walls.
 const FQuat Turn=FRotator(90*Shapes.RandRange(0,3),90*Shapes.RandRange(0,3),90*Shapes.RandRange(0,3)).Quaternion();
 Chip->SetWorldScale3D(Turn.UnrotateVector(Size).GetAbs());
 Chip->AddLocalRotation(Turn);
}

void ACampusMode::Fire(FVector Eye,FVector Goal){
 FireTime=Age;
 const FVector Aim=Goal-Eye;
 auto& P=Pulses.AddDefaulted_GetRef();
 P.Launched=Age;
 P.Last=P.From=Eye+Aim.Rotation().Quaternion().RotateVector({92,21,-18})*FMath::Min(1.,Aim.Size()/200.);
 P.To=Goal;
 P.Duration=FMath::Clamp(.12+Aim.Size()*.00018,.12,1.35);
 P.Lift=FMath::Min(170.,Aim.Size()*.075);
 auto* Plane=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Plane.Plane"));
 for(int i=0;i<28;i++){
  auto* Sprite=SpawnBox(P.From,{1,1,1},FColor::White,"glass",0,true);
  Sprite->SetCollisionEnabled(ECollisionEnabled::NoCollision);
  Sprite->SetCastShadow(false);
  Sprite->SetStaticMesh(Plane);
  auto* M=UMaterialInstanceDynamic::Create(Smoke,Campus);
  M->SetVectorParameterValue("Tint",i==0?FLinearColor(45,27,7):i<14?FLinearColor(14,2,.08):FLinearColor(.32,.26,.2));
  Sprite->SetMaterial(0,M);
  Sprite->SetVisibility(false);
  P.Trail.Add(Sprite);
 }
}

void ACampusMode::Fly(FVector Eye){
 for(int j=Pulses.Num()-1;j>=0;j--){
  auto& P=Pulses[j];
  // Cooldown exceeds one flight segment. Each pulse keeps its own launch time.
  auto Path=[&](double U){return FMath::Lerp(P.From,P.To,U)+FVector::UpVector*(4*U*(1-U)*P.Lift);};
  const double T=FMath::Min(1.,double(Age-P.Launched)/P.Duration);
  const FVector Next=Path(T);
  FHitResult Hit;
  const FVector End=T>=1?Next+(Next-P.Last).GetSafeNormal()*3:Next;
  const bool Contact=GetWorld()->LineTraceSingleByChannel(Hit,P.Last,End,ECC_Visibility,
    FCollisionQueryParams(NAME_None,false,GetWorld()->GetFirstPlayerController()->GetPawn()));
  if(Contact||T>=1){
   for(auto* Sprite:P.Trail)Sprite->DestroyComponent();
   Pulses.RemoveAtSwap(j);
   if(Contact)Blast(Hit.ImpactPoint,Hit.ImpactNormal);
   continue;
  }
  P.Last=Next;
  for(int i=0;i<P.Trail.Num();i++){
   auto* Sprite=P.Trail[i];
   const double U=T-i*.006/P.Duration;
   Sprite->SetVisibility(U>=0);
   if(U<0)continue;
   const FVector Pos=Path(U);
   const double Diameter=i==0?39:i<14?27-i:18+(i-14)*2;
   Sprite->SetWorldTransform(FTransform(FRotationMatrix::MakeFromZ(Eye-Pos).ToQuat(),Pos,FVector(Diameter*.01)));
   CastChecked<UMaterialInstanceDynamic>(Sprite->GetMaterial(0))->SetScalarParameterValue("Alpha",(i<14?1.:.54)*(1.-i/28.));
  }
 }
}

// Neighbouring cells share displaced corners, including the diagonal neighbours.
// Only exposed sides receive a chipped profile. Unbroken surfaces retain their material.
void ACampusMode::CutEdges(FVector Point){
 for(auto It=Edges.CreateIterator();It;++It)if(Blocks[It.Key()].Gone){
  Masks.Remove(It.Key());It.Value()->DestroyComponent();It.RemoveCurrent();
 }
 for(const auto* Set:{&Walls,&Surfaces})for(const auto& G:*Set){
  const auto& Base=Blocks[G.Base].Pose;
  const auto Local=Base.InverseTransformPositionNoScale(Point);
  const auto Size=Base.GetScale3D()*100;
  const double Along=G.AlongX?Local.X:Local.Y,Across=G.Flat?Local.Y:Local.Z;
  const double Margin=1450;
  if(Along< -Margin||Along>(G.AlongX?Size.X:Size.Y)*G.Across+Margin||
     Across< -Margin||Across>(G.Flat?Size.Y:Size.Z)*G.Rows+Margin||
     FMath::Abs(G.Flat?Local.Z:G.AlongX?Local.Y:Local.X)>Margin)continue;
  const FVector U=Base.GetRotation().RotateVector(G.AlongX?FVector::ForwardVector:FVector::RightVector);
  const FVector Z=G.Flat?Base.GetRotation().GetRightVector():FVector::UpVector,W=U.Cross(Z);
  const FVector Dim=Base.GetScale3D()*100;
  const double A=G.AlongX?Dim.X:Dim.Y,B=G.Flat?Dim.Y:Dim.Z,D=(G.Flat?Dim.Z:G.AlongX?Dim.Y:Dim.X)*.5;
  auto Missing=[&](int x,int y){
   return x>=0&&x<G.Across&&y>=0&&y<G.Rows&&Blocks[G.Base+x*G.Rows+y].Gone;
  };
  for(int x=0;x<G.Across;x++)for(int y=0;y<G.Rows;y++){
   const int Id=G.Base+x*G.Rows+y;
   auto& Cell=Blocks[Id];
   if(Cell.Gone)continue;
   int Mask=0;
   for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)Mask=Mask*2+Missing(x+a,y+b);
   if(!Mask||Masks.FindRef(Id)==Mask)continue;
   Masks.Add(Id,Mask);
   auto*& Mesh=Edges.FindOrAdd(Id);
   if(!Mesh){
    auto Hidden=Cell.Pose;Hidden.SetLocation({0,0,-100000});
    Cell.Batch->UpdateInstanceTransform(Cell.Index,Hidden,true,true,true);
    Mesh=NewObject<UProceduralMeshComponent>(Campus);
    Mesh->SetWorldLocation(Cell.Pose.GetLocation());
    Mesh->SetCollisionProfileName(TEXT("BlockAllDynamic"));
    Mesh->SetGenerateOverlapEvents(false);
    Mesh->RegisterComponent();
   }
   auto Corner=[&](int a,int b){
    const int i=x+a,j=y+b;
    const int bl=Missing(i-1,j-1),br=Missing(i,j-1),tl=Missing(i-1,j),tr=Missing(i,j);
    double dx=0,dy=0;
    if(bl+br+tl+tr){
     FRandomStream J(Variation^(G.Base+i*65537+j));
     // Relax inward and outward turns in opposite directions. A straight
     // section has no systematic offset toward either side of the grid.
     const int Count=bl+br+tl+tr;
     const double Pull=Count==1?-.32:Count==3?.34:0.;
     dx=FMath::Clamp((bl+tl-br-tr)*Pull+J.FRandRange(-.1,.1),-.36,.36);
     dy=FMath::Clamp((bl+br-tl-tr)*Pull+J.FRandRange(-.1,.1),-.36,.36);
     if(i==0||i==G.Across)dx=0;
     if(j==0||j==G.Rows)dy=0;
    }
    return U*((a-.5+dx)*A)+Z*((b-.5+dy)*B);
   };
   const FVector C[]={Corner(0,0),Corner(1,0),Corner(1,1),Corner(0,1)};
   const FVector Mid=(C[0]+C[1]+C[2]+C[3])*.25;
   const bool Cut[]={Missing(x,y-1),Missing(x+1,y),Missing(x,y+1),Missing(x-1,y)};
   TArray<FVector> V[2],Normals[2];
   TArray<int32> Ind[2];
   TArray<FVector2D> UV[2];
   auto Tri=[&](int k,FVector p,FVector q,FVector r,FVector Out){
    FVector n=(q-p).Cross(r-p).GetSafeNormal();
    if(n.Dot(Out)<0){Swap(q,r);n=-n;}
    const int t=V[k].Num();
    Ind[k].Append({t,t+2,t+1});
    for(FVector v:{p,q,r}){
     V[k].Add(v);Normals[k].Add(n);
     UV[k].Add(FVector2D(k?v.Dot(U+Z)/60:v.Dot(U)/A+.5,k?v.Dot(W)/60:.5-v.Z/B));
    }
   };
   FRandomStream Noise(Variation^(Id*173));
   for(int e=0;e<4;e++){
    const FVector L=C[e],R=C[(e+1)%4],Out=(R-L).Cross(W).GetSafeNormal();
    FVector F=L+W*D,H=L-W*D;
    const int Count=Cut[e]?7:1;
    for(int j=1;j<=Count;j++){
     FVector P=FMath::Lerp(L,R,double(j)/Count);
     FVector Q=P;
     if(j<Count){
      const double Bias=.13*FMath::Sin((Id+e)*1.72+j*.73);
      P+=(Mid-P)*(Bias+Noise.FRandRange(-.14,.26));
      Q+=(Mid-Q)*(Bias+Noise.FRandRange(-.14,.24));
     }
     P+=W*D;Q-=W*D;
     Tri(0,Mid+W*D,F,P,W);Tri(0,Mid-W*D,H,Q,-W);
     Tri(Cut[e],F,H,Q,Out);Tri(Cut[e],F,Q,P,Out);
     F=P;H=Q;
    }
   }
   Mesh->ClearAllMeshSections();
   for(int k=0;k<2;k++)if(V[k].Num()){
    Mesh->CreateMeshSection(k,V[k],Ind[k],Normals[k],UV[k],TArray<FColor>(),TArray<FProcMeshTangent>(),true);
    Mesh->SetMaterial(k,k&&Cell.Kind=="stone"?Concrete.Get():Cell.Batch->GetMaterial(0));
   }
  }
 }
}
