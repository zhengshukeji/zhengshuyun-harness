import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.cert.X509Certificate;
import net.jsign.jca.CertumCloudCredentials;
import net.jsign.jca.CertumCloudSigningService;

/** 仅导出本次签名所用的公开叶证书。多张有效证书需要先明确发布身份。 */
final class CertumCertificate {
    public static void main(String[] args) throws Exception {
        var credentials = new CertumCloudCredentials(System.getenv("CERTUM_USERNAME"), System.getenv("CERTUM_TOTP_SEED"));
        var service = new CertumCloudSigningService(null, credentials);
        var aliases = service.aliases();
        if (aliases.size() != 1) {
            throw new IllegalStateException("Expected exactly one valid certificate on the SimplySign card");
        }
        var leaf = (X509Certificate) service.getCertificateChain(aliases.get(0))[0];
        leaf.checkValidity();
        if (leaf.getBasicConstraints() != -1 || !"RSA".equals(leaf.getPublicKey().getAlgorithm())
                || leaf.getExtendedKeyUsage() == null || !leaf.getExtendedKeyUsage().contains("1.3.6.1.5.5.7.3.3")) {
            throw new IllegalStateException("Expected an RSA Code Signing certificate");
        }
        Files.write(Path.of(args[0]), leaf.getEncoded(), StandardOpenOption.CREATE_NEW);
    }
}
