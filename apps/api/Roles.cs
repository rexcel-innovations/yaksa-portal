// Officer roles. Only current grants in the Mandates table confer them.
static class Roles
{
    public const string Officer="RegistrationOfficer",AcademicDirector="AcademicDirector",Committee="Committee",
        President="President",Trustee="Trustee",SecretaryGeneral="SecretaryGeneral",FinancialSecretary="FinancialSecretary",
        AssistantSecretary="AssistantSecretary",WelfareOfficer="WelfareOfficer",SportsDirector="SportsDirector",
        SocialDirector="SocialDirector",PublicRelations="PublicRelations",Editor="Editor",Admin="AccessAdministrator",
        Reviewer="AssignedReviewer";

    // Staff hold one grant at a time. This order names a user's role.
    public static readonly string[] Staff=[Officer,AcademicDirector,Committee,President,Trustee,SecretaryGeneral,
        FinancialSecretary,AssistantSecretary,WelfareOfficer,SportsDirector,SocialDirector,PublicRelations,Editor,Admin];
}
